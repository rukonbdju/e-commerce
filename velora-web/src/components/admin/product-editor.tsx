'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { CheckboxField, SelectField, TextAreaField, TextField } from '@/components/ui/field';
import { Tabs } from '@/components/ui/tabs';
import { useAction, useQuery } from '@/hooks/use-api';
import { categoryOptions, cleanSizeGuide } from '@/lib/admin-catalog';
import { api } from '@/lib/api-client';
import { formatEnum } from '@/lib/formatters';
import {
  GENDERS,
  PRODUCT_TYPES,
  type AgeGroup,
  type Brand,
  type Category,
  type Product,
  type ProductAttribute,
} from '@/types/catalog';
import { Card, ErrorMessage, PageHeader } from './common';
import { ImageUploader } from './image-uploader';
import { ProductStatusSelect } from './product-status';
import { SizeGuideEditor } from './size-guide-editor';
import { VariantsManager } from './variants-manager';

type TabId = 'basic' | 'description' | 'size-guide' | 'variants' | 'images';

const toForm = (product: Product | null) => ({
  name: product?.name ?? '',
  slug: product?.slug ?? '',
  categoryId: String(product?.categoryId ?? ''),
  ageGroupId: String(product?.ageGroupId ?? ''),
  brandId: String(product?.brandId ?? ''),
  gender: product?.gender ?? 'UNISEX',
  productType: product?.productType ?? 'CLOTHING',
  basePrice: String(product?.basePrice ?? ''),
  isFeatured: product?.isFeatured ?? false,
  shortDescription: product?.shortDescription ?? '',
  description: product?.description ?? '',
  metaTitle: product?.metaTitle ?? '',
  metaDescription: product?.metaDescription ?? '',
  attributes: product?.attributes.map(({ key, value }) => ({ key, value })) ?? [],
  sizeGuide: product?.sizeGuide ?? null,
});

type Form = ReturnType<typeof toForm>;

const isFilled = ({ key, value }: ProductAttribute) => Boolean(key.trim() || value.trim());

/** Blank numbers are sent as null, which the API rejects for the ones it requires. */
const toNumber = (text: string) => (text.trim() === '' ? null : Number(text));

const toBody = (form: Form) => ({
  ...form,
  slug: form.slug.trim() || undefined,
  categoryId: toNumber(form.categoryId),
  ageGroupId: toNumber(form.ageGroupId),
  brandId: toNumber(form.brandId),
  basePrice: toNumber(form.basePrice),
  shortDescription: form.shortDescription.trim() || null,
  metaTitle: form.metaTitle.trim() || null,
  metaDescription: form.metaDescription.trim() || null,
  attributes: form.attributes.filter(isFilled),
  sizeGuide: cleanSizeGuide(form.sizeGuide),
});

function tabOf(field: string): TabId {
  if (field.startsWith('sizeGuide')) return 'size-guide';
  return /^(shortDescription|description|meta|attributes)/.test(field) ? 'description' : 'basic';
}

export function ProductEditor({
  product,
  onChanged = () => {},
}: {
  /** Null while creating one. */
  product: Product | null;
  onChanged?: () => void;
}) {
  const router = useRouter();
  const categories = useQuery<Category[]>('/admin/categories');
  const ageGroups = useQuery<AgeGroup[]>('/admin/attributes/age-groups');
  const brands = useQuery<Brand[]>('/admin/attributes/brands');
  const [tab, setTab] = useState<TabId>('basic');
  const [form, setForm] = useState(() => toForm(product));
  const [savedForm, setSavedForm] = useState(form);
  const { busy, error, fields, run } = useAction();
  const publishing = useAction();

  const isDirty = JSON.stringify(form) !== JSON.stringify(savedForm);
  const set = (changes: Partial<Form>) => setForm((current) => ({ ...current, ...changes }));

  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const attributes = form.attributes.filter(isFilled);
    set({ attributes }); // so that errors, which go by index, land on the right row
    const failure = await run(async () => {
      const body = toBody(form);
      const { data } = product
        ? await api.patch<Product>(`/admin/products/${product.id}`, body)
        : await api.post<Product>('/admin/products', body);
      setForm(toForm(data));
      setSavedForm(toForm(data));
      if (product) onChanged();
      else router.replace(`/admin/products/${data.id}`);
    });
    const tabs = Object.keys(failure?.fields ?? {}).map(tabOf);
    if (tabs.length > 0 && !tabs.includes(tab)) setTab(tabs[0]!);
  }

  async function setStatus(status: Product['status']) {
    await publishing.run(() => api.patch(`/admin/products/${product!.id}`, { status }));
    onChanged();
  }

  const isPublishErrorSolved =
    publishing.error?.code === 'NO_ACTIVE_VARIANT' &&
    product?.variants.some(({ isActive }) => isActive);

  const basic = (
    <Card className="grid gap-4 md:grid-cols-2">
      <TextField
        label="Name"
        maxLength={200}
        value={form.name}
        error={fields.name}
        onChange={({ target }) => set({ name: target.value })}
      />
      <TextField
        label="Slug"
        maxLength={220}
        value={form.slug}
        error={fields.slug}
        hint={product ? 'Used in the page address.' : 'Blank: made from the name.'}
        onChange={({ target }) => set({ slug: target.value })}
      />
      <SelectField
        label="Category"
        value={form.categoryId}
        error={fields.categoryId && 'Choose a category.'}
        options={[
          { value: '', label: 'Choose a category' },
          ...categoryOptions(categories.data ?? []),
        ]}
        onChange={({ target }) => set({ categoryId: target.value })}
      />
      <SelectField
        label="Age group"
        value={form.ageGroupId}
        error={fields.ageGroupId && 'Choose an age group.'}
        options={[
          { value: '', label: 'Choose an age group' },
          ...(ageGroups.data ?? []).map(({ id, name }) => ({ value: id, label: name })),
        ]}
        onChange={({ target }) => set({ ageGroupId: target.value })}
      />
      <SelectField
        label="Gender"
        value={form.gender}
        error={fields.gender}
        options={GENDERS.map((value) => ({ value, label: formatEnum(value) }))}
        onChange={({ target }) => set({ gender: target.value as Form['gender'] })}
      />
      <SelectField
        label="Type"
        value={form.productType}
        error={fields.productType}
        options={PRODUCT_TYPES.map((value) => ({ value, label: formatEnum(value) }))}
        onChange={({ target }) => set({ productType: target.value as Form['productType'] })}
      />
      <TextField
        label="Base price (৳, VAT included)"
        type="number"
        min={0}
        step="0.01"
        value={form.basePrice}
        error={fields.basePrice}
        onChange={({ target }) => set({ basePrice: target.value })}
      />
      <SelectField
        label="Brand (optional)"
        value={form.brandId}
        error={fields.brandId}
        options={[
          { value: '', label: 'No brand' },
          ...(brands.data ?? []).map(({ id, name }) => ({ value: id, label: name })),
        ]}
        onChange={({ target }) => set({ brandId: target.value })}
      />
      <CheckboxField
        label="Featured on the homepage"
        checked={form.isFeatured}
        onChange={({ target }) => set({ isFeatured: target.checked })}
      />
    </Card>
  );

  const description = (
    <div className="space-y-4">
      <Card className="space-y-4">
        <TextAreaField
          label="Short description"
          rows={2}
          maxLength={500}
          value={form.shortDescription}
          error={fields.shortDescription}
          onChange={({ target }) => set({ shortDescription: target.value })}
        />
        <TextAreaField
          label="Description"
          rows={8}
          maxLength={20_000}
          value={form.description}
          error={fields.description}
          onChange={({ target }) => set({ description: target.value })}
        />
      </Card>
      <Card className="space-y-3">
        <h2 className="font-semibold">Attributes</h2>
        {form.attributes.map((attribute, index) => {
          const edit = (changes: Partial<ProductAttribute>) =>
            set({ attributes: form.attributes.with(index, { ...attribute, ...changes }) });
          return (
            <div key={index} className="flex items-start gap-2">
              <div className="flex-1">
                <TextField
                  label={`Attribute ${index + 1} name`}
                  hideLabel
                  placeholder="Material"
                  maxLength={60}
                  value={attribute.key}
                  error={fields[`attributes.${index}.key`]}
                  onChange={({ target }) => edit({ key: target.value })}
                />
              </div>
              <div className="flex-1">
                <TextField
                  label={`Attribute ${index + 1} value`}
                  hideLabel
                  placeholder="Cotton"
                  maxLength={150}
                  value={attribute.value}
                  error={fields[`attributes.${index}.value`]}
                  onChange={({ target }) => edit({ value: target.value })}
                />
              </div>
              <Button
                variant="link"
                aria-label={`Remove attribute ${index + 1}`}
                onClick={() => set({ attributes: form.attributes.toSpliced(index, 1) })}
              >
                Remove
              </Button>
            </div>
          );
        })}
        <Button
          variant="secondary"
          disabled={form.attributes.length >= 30}
          onClick={() => set({ attributes: [...form.attributes, { key: '', value: '' }] })}
        >
          Add attribute
        </Button>
      </Card>
      <Card className="space-y-4">
        <h2 className="font-semibold">Search engines</h2>
        <TextField
          label="Meta title"
          maxLength={160}
          value={form.metaTitle}
          error={fields.metaTitle}
          onChange={({ target }) => set({ metaTitle: target.value })}
        />
        <TextAreaField
          label="Meta description"
          rows={2}
          maxLength={320}
          value={form.metaDescription}
          error={fields.metaDescription}
          onChange={({ target }) => set({ metaDescription: target.value })}
        />
      </Card>
    </div>
  );

  return (
    <>
      <PageHeader title={product?.name ?? 'New product'}>
        {product && (
          <ProductStatusSelect
            name={product.name}
            status={product.status}
            disabled={publishing.busy}
            onChange={(status) => void setStatus(status)}
          />
        )}
      </PageHeader>
      {!isPublishErrorSolved && <ErrorMessage error={publishing.error} />}
      <ErrorMessage
        error={categories.error ?? ageGroups.error ?? brands.error ?? null}
        onRetry={() => {
          categories.reload();
          ageGroups.reload();
          brands.reload();
        }}
      />
      <ErrorMessage error={error} />
      <form id="product-form" noValidate onSubmit={(event) => void submit(event)} />
      <Tabs<TabId>
        label="Product sections"
        active={tab}
        onChange={setTab}
        keepMounted
        tabs={[
          { id: 'basic', label: 'Basic info', content: basic },
          { id: 'description', label: 'Description and attributes', content: description },
          {
            id: 'size-guide',
            label: 'Size guide',
            content: (
              <Card>
                <SizeGuideEditor
                  value={form.sizeGuide}
                  errors={fields}
                  onChange={(sizeGuide) => set({ sizeGuide })}
                />
              </Card>
            ),
          },
          {
            id: 'variants',
            label: 'Variants',
            disabled: !product,
            content: product && <VariantsManager product={product} onChanged={onChanged} />,
          },
          {
            id: 'images',
            label: 'Images',
            disabled: !product,
            content: product && <ImageUploader product={product} onChanged={onChanged} />,
          },
        ]}
      />
      {tab !== 'variants' && tab !== 'images' && (
        <div className="sticky bottom-0 mt-4 flex items-center gap-3 border-t border-line bg-admin py-3">
          <Button type="submit" form="product-form" disabled={busy || (!!product && !isDirty)}>
            {busy ? 'Saving…' : product ? 'Save changes' : 'Create draft'}
          </Button>
          <p role="status" className="text-sm text-ink-soft">
            {!product && 'Add variants and images after creating the draft.'}
            {product && (isDirty ? 'Unsaved changes' : 'All changes saved')}
          </p>
        </div>
      )}
    </>
  );
}
