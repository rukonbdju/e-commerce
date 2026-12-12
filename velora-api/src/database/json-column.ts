import { DataType, type Model } from 'sequelize-typescript';

/** A JSON column. MariaDB stores JSON as text, so the driver returns a string to parse. */
export const jsonColumn = (property: string, field: string) => ({
  type: DataType.JSON,
  field,
  get(this: Model): unknown {
    const value: unknown = this.getDataValue(property);
    return typeof value === 'string' ? JSON.parse(value) : value;
  },
});
