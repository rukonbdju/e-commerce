// Keep in step with velora-api/src/common/utils/bd-phone.util.ts.
const BD_PHONE = /^(?:\+?88)?(01[3-9]\d{8})$/;

/** Returns a Bangladesh mobile number as 01XXXXXXXXX, or undefined if it is not one. */
export function parseBdPhone(phone: string): string | undefined {
  return BD_PHONE.exec(phone.replace(/[\s-]/g, ''))?.[1];
}
