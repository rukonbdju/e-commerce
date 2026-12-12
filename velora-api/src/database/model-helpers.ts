import { Op, type FindOptions, type Model, type ModelStatic } from 'sequelize';
import { apiError } from '../common/api-error';

/** Finds a row or responds 404 with a code such as PRODUCT_NOT_FOUND. */
export async function findOrFail<M extends Model>(
  model: ModelStatic<M>,
  id: number,
  options: FindOptions = {},
): Promise<M> {
  const row = await model.findOne({ ...options, where: { ...options.where, id } } as FindOptions);
  if (row) return row;
  const name = model.name.replace(/(?<=[a-z])(?=[A-Z])/g, '_').toUpperCase();
  throw apiError(404, `${name}_NOT_FOUND`, 'This record does not exist.');
}

/** Drops fields a partial DTO left undefined, which Sequelize would save as null. */
export function definedOnly<T extends object>(values: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}

/** A LIKE condition that treats % and _ in user input as plain text. */
export const contains = (text: string) => ({
  [Op.like]: `%${text.replace(/[\\%_]/g, '\\$&')}%`,
});
