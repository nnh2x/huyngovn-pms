/** Delivery-location-specific import row shape (one Excel row). */
export type LocationImportRow = {
  code: string;
  name: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  postalCode?: string;
  country?: string;
  receivingContactName?: string;
  receivingContactPhone?: string;
  receivingContactEmail?: string;
};

/** Existing delivery_locations row as read during import validation. */
export type ExistingLocation = {
  id: string;
  code: string;
  name: string;
  address_line1: string;
  address_line2: string | null;
  city: string;
  postal_code: string | null;
  country: string;
  receiving_contact_name: string | null;
  receiving_contact_phone: string | null;
  receiving_contact_email: string | null;
  updated_at: Date;
};
