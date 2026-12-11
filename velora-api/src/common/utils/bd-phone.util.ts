const BD_PHONE = /^(?:\+?88)?(01[3-9]\d{8})$/;

function parse(phone: string): string | undefined {
  return BD_PHONE.exec(phone.replace(/[\s-]/g, ''))?.[1];
}

export function isValidBdPhone(phone: string): boolean {
  return parse(phone) !== undefined;
}

/** Returns 01XXXXXXXXX, the form stored in the database. */
export function normalizeBdPhone(phone: string): string {
  const normalized = parse(phone);
  if (!normalized) throw new Error('INVALID_BD_PHONE');
  return normalized;
}
