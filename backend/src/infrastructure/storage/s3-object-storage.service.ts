import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import {
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
  DeleteObjectCommand,
  DeleteObjectsCommand,
} from '@aws-sdk/client-s3';

const IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'gif',
  'webp',
  'svg',
  'avif',
  'bmp',
]);

@Injectable()
export class S3ObjectStorage {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor() {
    const endpoint = process.env.S3_ENDPOINT;
    const configured = process.env.S3_BUCKET?.trim();
    if (!configured) {
      throw new ServiceUnavailableException('S3 bucket is not configured');
    }
    this.bucket = configured;
    this.client = new S3Client({
      region: process.env.S3_REGION ?? 'ap-southeast-1',
      ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
      ...(process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY
        ? {
            credentials: {
              accessKeyId: process.env.S3_ACCESS_KEY_ID,
              secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
            },
          }
        : {}),
    });
  }

  checksum(data: Buffer): string {
    return createHash('sha256').update(data).digest('hex');
  }

  async put(key: string, data: Buffer, contentType: string): Promise<void> {
    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: data,
          ContentType: contentType,
        }),
      );
    } catch {
      throw new ServiceUnavailableException('Object storage is unavailable');
    }
  }

  async get(key: string): Promise<Buffer> {
    try {
      const response = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      return Buffer.from(await response.Body!.transformToByteArray());
    } catch {
      throw new ServiceUnavailableException('Object storage is unavailable');
    }
  }

  async readObject(key: string): Promise<{
    body: Buffer;
    contentType: string;
    filename: string;
    inline: boolean;
  }> {
    const safe = safeKey(key);
    const extension = extensionOf(safe);
    const kind = contentTypeOf(extension);
    return {
      body: await this.get(safe),
      contentType: kind.type,
      filename: safe.split('/').pop() || 'file',
      inline: kind.inline,
    };
  }

  async delete(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }

  async removeObject(key: string): Promise<{ deleted: number }> {
    const safe = safeKey(key);
    try {
      await this.delete(safe);
      return { deleted: 1 };
    } catch (error) {
      throw storageError(error);
    }
  }

  async removePrefix(prefix: string): Promise<{ deleted: number }> {
    const folder = safePrefix(prefix);
    if (!folder.endsWith('/')) {
      throw new BadRequestException('Invalid prefix');
    }
    let token: string | undefined;
    let deleted = 0;
    try {
      for (let page = 0; page < 200; page += 1) {
        const response = await this.client.send(
          new ListObjectsV2Command({
            Bucket: this.bucket,
            Prefix: folder,
            ContinuationToken: token,
            MaxKeys: 1000,
          }),
        );
        const keys = (response.Contents ?? [])
          .map((object) => object.Key ?? '')
          .filter((key) => key.length > 0);
        if (keys.length > 0) {
          const result = await this.client.send(
            new DeleteObjectsCommand({
              Bucket: this.bucket,
              Delete: {
                Objects: keys.map((Key) => ({ Key })),
                Quiet: true,
              },
            }),
          );
          if (result.Errors?.length) {
            throw new ServiceUnavailableException(
              'Object storage is unavailable',
            );
          }
          deleted += keys.length;
        }
        if (!response.IsTruncated || !response.NextContinuationToken) {
          return { deleted };
        }
        token = response.NextContinuationToken;
      }
      return { deleted };
    } catch (error) {
      if (
        error instanceof ServiceUnavailableException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      throw storageError(error);
    }
  }

  async list(prefix?: string, token?: string) {
    const folder = safePrefix(prefix);
    try {
      const response = await this.client.send(
        new ListObjectsV2Command({
          Bucket: this.bucket,
          Prefix: folder || undefined,
          Delimiter: '/',
          ContinuationToken: token || undefined,
          MaxKeys: 200,
        }),
      );
      const folders = (response.CommonPrefixes ?? [])
        .map((item) => item.Prefix ?? '')
        .filter((item) => item.length > 0);
      const objects = (response.Contents ?? [])
        .filter((object) => {
          const key = object.Key ?? '';
          return key.length > 0 && key !== folder && !key.endsWith('/');
        })
        .map((object) => {
          const key = object.Key ?? '';
          return {
            key,
            size: object.Size ?? 0,
            lastModified: object.LastModified?.toISOString() ?? null,
            image: IMAGE_EXTENSIONS.has(extensionOf(key)),
          };
        });
      return {
        bucket: this.bucket,
        prefix: folder,
        folders,
        objects,
        nextToken: response.IsTruncated
          ? (response.NextContinuationToken ?? null)
          : null,
      };
    } catch (error) {
      const name = error instanceof Error ? error.name : 'S3Error';
      throw new ServiceUnavailableException(
        name === 'AccessDenied' || name === 'AccessDeniedException'
          ? 'The storage key cannot list this bucket'
          : 'Object storage is unavailable',
      );
    }
  }
}

function contentTypeOf(extension: string): { type: string; inline: boolean } {
  if (extension === 'jpg' || extension === 'jpeg')
    return { type: 'image/jpeg', inline: true };
  if (extension === 'png') return { type: 'image/png', inline: true };
  if (extension === 'gif') return { type: 'image/gif', inline: true };
  if (extension === 'webp') return { type: 'image/webp', inline: true };
  if (extension === 'svg') return { type: 'image/svg+xml', inline: true };
  if (extension === 'avif') return { type: 'image/avif', inline: true };
  if (extension === 'bmp') return { type: 'image/bmp', inline: true };
  if (extension === 'pdf') return { type: 'application/pdf', inline: true };
  if (extension === 'txt' || extension === 'csv' || extension === 'log') {
    return { type: 'text/plain; charset=utf-8', inline: true };
  }
  if (extension === 'json') return { type: 'application/json', inline: true };
  if (extension === 'xml') return { type: 'application/xml', inline: true };
  return { type: 'application/octet-stream', inline: false };
}

function storageError(error: unknown): ServiceUnavailableException {
  const name = error instanceof Error ? error.name : 'S3Error';
  if (name === 'AccessDenied' || name === 'AccessDeniedException') {
    return new ServiceUnavailableException(
      'The storage key cannot change this bucket',
    );
  }
  return new ServiceUnavailableException('Object storage is unavailable');
}

function safePrefix(prefix?: string): string {
  const value = (prefix ?? '').trim().replace(/^\/+/, '');
  if (!value) return '';
  if (value.split('/').some((part) => part === '..' || part === '.')) {
    throw new BadRequestException('Invalid prefix');
  }
  return value;
}

function safeKey(key: string): string {
  const value = key.trim().replace(/^\/+/, '');
  if (!value || value.endsWith('/')) {
    throw new BadRequestException('Invalid object key');
  }
  if (value.split('/').some((part) => part === '..' || part === '.')) {
    throw new BadRequestException('Invalid object key');
  }
  return value;
}

function extensionOf(key: string): string {
  const name = key.split('/').pop() ?? '';
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
}
