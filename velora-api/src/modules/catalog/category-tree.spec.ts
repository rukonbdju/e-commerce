import { buildCategoryTree, categoryIdsUnder } from './category-tree';

const category = (id: number, parentId: number | null) => ({
  id,
  parentId,
  name: `Category ${id}`,
  slug: `category-${id}`,
  description: null,
  imageUrl: null,
});

describe('category tree', () => {
  // 9's parent is inactive, so it is not in the list.
  const tree = buildCategoryTree([
    category(1, null),
    category(2, 1),
    category(3, 2),
    category(4, null),
    category(9, 8),
  ]);

  it('nests categories and leaves out those without their parent', () => {
    expect(tree).toMatchObject([
      { id: 1, children: [{ id: 2, children: [{ id: 3, children: [] }] }] },
      { id: 4, children: [] },
    ]);
  });

  it('collects a category and everything below it', () => {
    expect(categoryIdsUnder(tree, 'category-1')).toEqual([1, 2, 3]);
    expect(categoryIdsUnder(tree, 'category-3')).toEqual([3]);
    expect(categoryIdsUnder(tree, 'category-9')).toEqual([]);
  });
});
