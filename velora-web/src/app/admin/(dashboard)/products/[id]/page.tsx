'use client';

import { use } from 'react';
import { ErrorMessage, Loading } from '@/components/admin/common';
import { ProductEditor } from '@/components/admin/product-editor';
import { useQuery } from '@/hooks/use-api';
import type { Product } from '@/types/catalog';

export default function EditProductPage({ params }: PageProps<'/admin/products/[id]'>) {
  const { id } = use(params);
  const { data, error, loading, reload } = useQuery<Product>(
    `/admin/products/${encodeURIComponent(id)}`,
  );
  return (
    <>
      {error && !loading && <ErrorMessage error={error} onRetry={reload} />}
      {!data && loading && <Loading />}
      {data && <ProductEditor key={id} product={data} onChanged={reload} />}
    </>
  );
}
