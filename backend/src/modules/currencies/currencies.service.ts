import {
  BadRequestException,
  BadGatewayException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Currency } from '../../database/entities/currency.entity';
import { CurrencyExchangeRate } from '../../database/entities/currency-exchange-rate.entity';
import {
  paginationSkipTake,
  toPaginatedResult,
} from '../../common/dto/pagination-query.dto';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import {
  CreateCurrencyDto,
  SyncCurrenciesDto,
  UpdateCurrencyDto,
  UpsertCurrencyRateDto,
} from './dto/currency.dto';
import { ListCurrenciesQueryDto } from './dto/list-currencies-query.dto';
import { ListCurrencyRatesQueryDto } from './dto/list-currency-rates-query.dto';

@Injectable()
export class CurrenciesService {
  constructor(
    @InjectRepository(Currency)
    private readonly currencies: Repository<Currency>,
    @InjectRepository(CurrencyExchangeRate)
    private readonly rates: Repository<CurrencyExchangeRate>,
    private readonly audit: AuditService,
  ) {}
  private tenant(user: RequestUser): string {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }
  async list(queryDto: ListCurrenciesQueryDto, user: RequestUser) {
    const tenantId = this.tenant(user);
    const { skip, take, page, limit } = paginationSkipTake(queryDto);
    const query = this.currencies
      .createQueryBuilder('currency')
      .where('currency.tenant_id = :tenantId', { tenantId });
    const term = queryDto.search?.trim().toLocaleLowerCase();
    if (term) {
      query.andWhere(
        '(LOWER(currency.code) LIKE :term OR LOWER(currency.name) LIKE :term OR LOWER(currency.symbol) LIKE :term)',
        { term: `%${term}%` },
      );
    }
    const [data, total] = await query
      .orderBy('currency.code', 'ASC')
      .skip(skip)
      .take(take)
      .getManyAndCount();
    return toPaginatedResult(data, total, page, limit);
  }
  async sync(dto: SyncCurrenciesDto, user: RequestUser) {
    const tenantId = this.tenant(user);
    const baseCode = dto.baseCurrencyCode.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(baseCode))
      throw new BadRequestException('Base currency must be a 3-letter code');

    let providerCurrencies: unknown, providerRates: unknown;
    try {
      const [currenciesResponse, ratesResponse] = await Promise.all([
        fetch('https://api.frankfurter.dev/v2/currencies', {
          signal: AbortSignal.timeout(10_000),
        }),
        fetch(`https://api.frankfurter.dev/v2/rates?base=${baseCode}`, {
          signal: AbortSignal.timeout(10_000),
        }),
      ]);
      if (!currenciesResponse.ok || !ratesResponse.ok)
        throw new Error(
          `Frankfurter returned ${currenciesResponse.status}/${ratesResponse.status}`,
        );
      [providerCurrencies, providerRates] = await Promise.all([
        currenciesResponse.json(),
        ratesResponse.json(),
      ]);
    } catch {
      throw new BadGatewayException(
        'Unable to retrieve currencies or rates from Frankfurter',
      );
    }

    if (!Array.isArray(providerCurrencies) || !Array.isArray(providerRates))
      throw new BadGatewayException(
        'Frankfurter returned an unexpected response',
      );
    const currencyRows = providerCurrencies.filter(
      (
        row,
      ): row is {
        iso_code: string;
        name: string;
        symbol?: string;
        type: string;
        end_date?: string | null;
      } =>
        !!row &&
        typeof row === 'object' &&
        'iso_code' in row &&
        'name' in row &&
        typeof row.iso_code === 'string' &&
        /^[A-Z]{3}$/.test(row.iso_code) &&
        typeof row.name === 'string' &&
        row.type === 'currency' &&
        (!row.end_date ||
          typeof row.end_date !== 'string' ||
          row.end_date >= new Date().toISOString().slice(0, 10)),
    );
    const baseCurrency = currencyRows.find((row) => row.iso_code === baseCode);
    if (!baseCurrency)
      throw new BadRequestException(`Frankfurter does not support ${baseCode}`);

    await this.currencies
      .createQueryBuilder()
      .insert()
      .into(Currency)
      .values(
        currencyRows.map((row) => ({
          tenantId,
          code: row.iso_code,
          name: row.name.slice(0, 100),
          symbol:
            typeof row.symbol === 'string' ? row.symbol.slice(0, 8) : null,
          decimalPlaces: 2,
          status: 'active' as const,
        })),
      )
      .orIgnore()
      .execute();

    const savedCurrencies = await this.currencies.find({ where: { tenantId } });
    const byCode = new Map(
      savedCurrencies.map((currency) => [currency.code, currency]),
    );
    const importedRates = providerRates.flatMap(
      (row): Partial<CurrencyExchangeRate>[] => {
        if (
          !row ||
          typeof row !== 'object' ||
          !('base' in row) ||
          !('quote' in row) ||
          !('rate' in row) ||
          !('date' in row)
        )
          return [];
        if (
          row.base !== baseCode ||
          typeof row.quote !== 'string' ||
          typeof row.rate !== 'number' ||
          !Number.isFinite(row.rate) ||
          row.rate <= 0 ||
          typeof row.date !== 'string' ||
          !/^\d{4}-\d{2}-\d{2}$/.test(row.date)
        )
          return [];
        const from = byCode.get(baseCode),
          to = byCode.get(row.quote);
        return from && to && from.id !== to.id
          ? [
              {
                tenantId,
                fromCurrencyId: from.id,
                toCurrencyId: to.id,
                rate: String(row.rate),
                rateDate: row.date,
                source: 'frankfurter',
              },
            ]
          : [];
      },
    );
    const existingBaseRates = await this.rates.find({
      where: { tenantId, fromCurrencyId: byCode.get(baseCode)!.id },
    });
    const manualTargets = new Set(
      existingBaseRates
        .filter((row) => row.source === 'manual')
        .map((row) => row.toCurrencyId),
    );
    const rateRows = importedRates.filter(
      (row) => !manualTargets.has(row.toCurrencyId!),
    );
    if (rateRows.length) {
      await this.rates.upsert(rateRows, [
        'tenantId',
        'fromCurrencyId',
        'toCurrencyId',
      ]);
    }
    const rateDate = importedRates[0]?.rateDate;
    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'currency_exchange_rates.synced',
      resourceType: 'currency_exchange_rate',
      metadata: {
        provider: 'frankfurter',
        baseCurrencyCode: baseCode,
        currencyCount: currencyRows.length,
        rateCount: rateRows.length,
        rateDate,
      },
    });
    return {
      provider: 'Frankfurter',
      baseCurrencyCode: baseCode,
      currencyCount: currencyRows.length,
      rateCount: rateRows.length,
      rateDate,
    };
  }
  async create(dto: CreateCurrencyDto, user: RequestUser) {
    const tenantId = this.tenant(user),
      code = dto.code.trim().toUpperCase();
    if (await this.currencies.findOne({ where: { tenantId, code } }))
      throw new ConflictException('Currency code already exists in tenant');
    const saved = await this.currencies.save(
      this.currencies.create({
        tenantId,
        code,
        name: dto.name.trim(),
        symbol: dto.symbol?.trim() || null,
        decimalPlaces: dto.decimalPlaces ?? 2,
        status: 'active',
      }),
    );
    await this.log(user, tenantId, 'currency.created', 'currency', saved.id);
    return saved;
  }
  async update(id: string, dto: UpdateCurrencyDto, user: RequestUser) {
    const tenantId = this.tenant(user),
      row = await this.currencies.findOne({ where: { id, tenantId } });
    if (!row) throw new NotFoundException('Currency not found');
    if (dto.name !== undefined) row.name = dto.name.trim();
    if (dto.symbol !== undefined) row.symbol = dto.symbol.trim() || null;
    if (dto.decimalPlaces !== undefined) row.decimalPlaces = dto.decimalPlaces;
    if (dto.status !== undefined) row.status = dto.status;
    const saved = await this.currencies.save(row);
    await this.log(user, tenantId, 'currency.updated', 'currency', id);
    return saved;
  }
  async listRates(queryDto: ListCurrencyRatesQueryDto, user: RequestUser) {
    const tenantId = this.tenant(user);
    const { skip, take, page, limit } = paginationSkipTake(queryDto);
    const currencyId = queryDto.currencyId;
    const currency = await this.currencies.findOne({
      where: { id: currencyId, tenantId },
    });
    if (!currency) throw new NotFoundException('Currency not found');
    const query = this.rates
      .createQueryBuilder('rate')
      .leftJoin(
        Currency,
        'sourceCurrency',
        'sourceCurrency.id = rate.from_currency_id AND sourceCurrency.tenant_id = :tenantId',
        { tenantId },
      )
      .leftJoin(
        Currency,
        'targetCurrency',
        'targetCurrency.id = rate.to_currency_id AND targetCurrency.tenant_id = :tenantId',
        { tenantId },
      )
      .where('rate.tenant_id = :tenantId', { tenantId })
      .andWhere(
        '(rate.from_currency_id = :currencyId OR rate.to_currency_id = :currencyId)',
        { currencyId },
      );
    const term = queryDto.search?.trim().toLocaleLowerCase();
    if (term) {
      query.andWhere(
        '(LOWER(sourceCurrency.code) LIKE :term OR LOWER(sourceCurrency.name) LIKE :term OR LOWER(targetCurrency.code) LIKE :term OR LOWER(targetCurrency.name) LIKE :term OR LOWER(CAST(rate.rate AS TEXT)) LIKE :term OR LOWER(CAST(rate.rate_date AS TEXT)) LIKE :term OR LOWER(rate.source) LIKE :term)',
        { term: `%${term}%` },
      );
    }
    const [data, total] = await query
      .orderBy('rate.createdAt', 'ASC')
      .skip(skip)
      .take(take)
      .getManyAndCount();
    return toPaginatedResult(data, total, page, limit);
  }
  async createRate(dto: UpsertCurrencyRateDto, user: RequestUser) {
    const tenantId = this.tenant(user);
    const pair = await this.validatePair(dto, tenantId);
    const dup = await this.rates.findOne({
      where: { tenantId, fromCurrencyId: pair[0].id, toCurrencyId: pair[1].id },
    });
    if (dup)
      throw new ConflictException(
        'Exchange rate already exists for this pair; edit it instead',
      );
    const saved = await this.rates.save(
      this.rates.create({
        tenantId,
        fromCurrencyId: pair[0].id,
        toCurrencyId: pair[1].id,
        rate: String(dto.rate),
        rateDate: new Date().toISOString().slice(0, 10),
        source: 'manual',
      }),
    );
    await this.log(
      user,
      tenantId,
      'currency_exchange_rate.created',
      'currency_exchange_rate',
      saved.id,
    );
    return saved;
  }
  async updateRate(id: string, dto: UpsertCurrencyRateDto, user: RequestUser) {
    const tenantId = this.tenant(user),
      row = await this.rates.findOne({ where: { id, tenantId } });
    if (!row) throw new NotFoundException('Exchange rate not found');
    const pair = await this.validatePair(dto, tenantId);
    const dup = await this.rates.findOne({
      where: { tenantId, fromCurrencyId: pair[0].id, toCurrencyId: pair[1].id },
    });
    if (dup && dup.id !== id)
      throw new ConflictException('Exchange rate already exists for this pair');
    row.fromCurrencyId = pair[0].id;
    row.toCurrencyId = pair[1].id;
    row.rate = String(dto.rate);
    row.rateDate = new Date().toISOString().slice(0, 10);
    row.source = 'manual';
    const saved = await this.rates.save(row);
    await this.log(
      user,
      tenantId,
      'currency_exchange_rate.updated',
      'currency_exchange_rate',
      id,
    );
    return saved;
  }
  private async validatePair(
    dto: UpsertCurrencyRateDto,
    tenantId: string,
  ): Promise<[Currency, Currency]> {
    if (dto.fromCurrencyId === dto.toCurrencyId)
      throw new BadRequestException('Currencies must differ');
    const [from, to] = await Promise.all([
      this.currencies.findOne({ where: { id: dto.fromCurrencyId, tenantId } }),
      this.currencies.findOne({ where: { id: dto.toCurrencyId, tenantId } }),
    ]);
    if (!from || !to)
      throw new NotFoundException('Currency not found in tenant');
    if (from.status !== 'active' || to.status !== 'active')
      throw new BadRequestException('Both currencies must be active');
    return [from, to];
  }
  private log(
    user: RequestUser,
    tenantId: string,
    action: string,
    resourceType: string,
    resourceId: string,
  ) {
    return this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action,
      resourceType,
      resourceId,
    });
  }
}
