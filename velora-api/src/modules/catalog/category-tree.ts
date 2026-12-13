import type { Category } from '../../database/models';

type CategoryFields = Pick<
  Category,
  'id' | 'parentId' | 'name' | 'slug' | 'description' | 'imageUrl'
>;

export interface CategoryNode extends Omit<CategoryFields, 'parentId'> {
  children: CategoryNode[];
}

/** Nests categories under their parents, in the given order. Leaves out any without its parent. */
export function buildCategoryTree(
  categories: CategoryFields[],
  parentId: number | null = null,
): CategoryNode[] {
  return categories
    .filter((category) => category.parentId === parentId)
    .map(({ id, name, slug, description, imageUrl }) => ({
      id,
      name,
      slug,
      description,
      imageUrl,
      children: buildCategoryTree(categories, id),
    }));
}

/** The IDs of all categories in the tree. */
export const categoryIds = (tree: CategoryNode[]): number[] =>
  tree.flatMap(({ id, children }) => [id, ...categoryIds(children)]);

/** The IDs of the category with this slug and everything below it; empty if there is none. */
export function categoryIdsUnder(tree: CategoryNode[], slug: string): number[] {
  return tree.flatMap((node) =>
    node.slug === slug ? categoryIds([node]) : categoryIdsUnder(node.children, slug),
  );
}
