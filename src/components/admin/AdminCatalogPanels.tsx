import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import type { Brand, Category, Coupon, HeroSlide, Product } from '../../types';
import { MEDIA } from '../../data/catalog';
import {
  removeBrand,
  removeCategory,
  removeCoupon,
  removeHeroSlide,
  removeProduct,
  saveBrand,
  saveCategory,
  saveCoupon,
  saveHeroSlide,
  saveProduct,
} from '../../lib/db';
import { cn, formatINR, sanitizeId } from '../../lib/utils';
import { Button, Input, SafeImage, Select, Textarea } from '../ui';

export function ProductsPanel({
  products,
  categories,
  brands,
  onProductsChange,
}: {
  products: Product[];
  categories: Category[];
  brands: Brand[];
  onProductsChange: (next: Product[]) => void;
}) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered = products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${p.name} ${p.sku} ${p.brand} ${p.category}`.toLowerCase().includes(q);
  });

  const startNew = () =>
    setEditing({
      id: '',
      sku: `VLT-${Math.floor(1000 + Math.random() * 9000)}`,
      name: '',
      brand: brands[0]?.name || 'Apple',
      category: categories[0]?.id || 'smartphones',
      price: 49990,
      originalPrice: 54990,
      stock: 15,
      rating: 4.7,
      reviewCount: 0,
      description: '',
      images: [MEDIA.smartphone],
      variants: [{ id: 'default', color: 'Graphite', colorHex: '#27272A', priceDelta: 0, stock: 15 }],
      specs: [{ label: 'Warranty', value: '1 Year Official India' }],
      warranty: '1 Year Official Manufacturer Warranty',
      returnPolicy: '10-day replacement policy',
      published: true,
      featured: false,
      trending: false,
      bestSeller: false,
      newArrival: true,
    });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.name || !editing.sku) return;
    setSaving(true);
    try {
      const id = sanitizeId(editing.id || editing.name);
      const record: Product = {
        ...(editing as Product),
        id,
        slug: id,
        price: Number(editing.price) || 0,
        originalPrice: Number(editing.originalPrice) || Number(editing.price) || 0,
        stock: Math.max(0, Number(editing.stock) || 0),
        images: editing.images?.length ? editing.images : [MEDIA.smartphone],
        variants: editing.variants?.length
          ? editing.variants
          : [{ id: 'default', color: 'Standard', colorHex: '#27272A', priceDelta: 0, stock: Number(editing.stock) || 0 }],
        specs: editing.specs?.length ? editing.specs : [],
      };
      await saveProduct(record);
      const exists = products.some((p) => p.id === id);
      onProductsChange(
        exists ? products.map((p) => (p.id === id ? record : p)) : [record, ...products],
      );
      setEditing(null);
      toast.success(exists ? 'Product updated.' : 'Product created.');
    } catch {
      toast.error('Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    try {
      await removeProduct(id);
      onProductsChange(products.filter((p) => p.id !== id));
      toast.success(`Deleted ${name}`);
    } catch {
      toast.error('Unable to delete product.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search products by name, brand, or SKU..."
          className="max-w-sm h-9 text-xs"
        />
        <Button variant="primary" size="sm" onClick={startNew}>
          <Plus className="h-4 w-4" />
          Add product
        </Button>
      </div>

      {editing && (
        <form onSubmit={handleSave} className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4 bg-neutral-50/50 dark:bg-neutral-900/30">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold">
              {editing.id ? 'Edit product' : 'New product'}
            </h3>
            <button type="button" onClick={() => setEditing(null)} className="text-xs text-neutral-500 cursor-pointer">
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input required placeholder="Product name" value={editing.name || ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            <Input required placeholder="SKU" value={editing.sku || ''} onChange={(e) => setEditing({ ...editing, sku: e.target.value })} />
            <Select value={editing.brand} onChange={(e) => setEditing({ ...editing, brand: e.target.value })}>
              {brands.map((b) => <option key={b.id} value={b.name}>{b.name}</option>)}
            </Select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Input type="number" required placeholder="Price (INR)" value={editing.price ?? ''} onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })} />
            <Input type="number" required placeholder="Original price" value={editing.originalPrice ?? ''} onChange={(e) => setEditing({ ...editing, originalPrice: Number(e.target.value) })} />
            <Input type="number" required placeholder="Stock" value={editing.stock ?? ''} onChange={(e) => setEditing({ ...editing, stock: Number(e.target.value) })} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input placeholder="Image URL" value={editing.images?.[0] || ''} onChange={(e) => setEditing({ ...editing, images: [e.target.value] })} />
            <Input placeholder="Warranty info" value={editing.warranty || ''} onChange={(e) => setEditing({ ...editing, warranty: e.target.value })} />
          </div>
          <Textarea placeholder="Product description" value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
          <div className="flex flex-wrap gap-5 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={Boolean(editing.published)} onChange={(e) => setEditing({ ...editing, published: e.target.checked })} className="accent-[#0066FF]" />
              Published
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={Boolean(editing.trending)} onChange={(e) => setEditing({ ...editing, trending: e.target.checked })} className="accent-[#0066FF]" />
              Trending
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={Boolean(editing.bestSeller)} onChange={(e) => setEditing({ ...editing, bestSeller: e.target.checked })} className="accent-[#0066FF]" />
              Best Seller
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={Boolean(editing.newArrival)} onChange={(e) => setEditing({ ...editing, newArrival: e.target.checked })} className="accent-[#0066FF]" />
              New Arrival
            </label>
          </div>
          <div className="flex gap-2">
            <Button type="submit" variant="primary" size="sm" disabled={saving}>
              {saving ? 'Saving...' : 'Save product'}
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-neutral-200 bg-neutral-50 text-xs text-neutral-500 dark:border-neutral-800 dark:bg-neutral-900/50">
            <tr>
              <th className="py-3 px-4 text-left font-medium">Product</th>
              <th className="py-3 px-4 text-left font-medium">SKU</th>
              <th className="py-3 px-4 text-left font-medium">Category</th>
              <th className="py-3 px-4 text-right font-medium">Price</th>
              <th className="py-3 px-4 text-right font-medium">Stock</th>
              <th className="py-3 px-4 text-left font-medium">Status</th>
              <th className="py-3 px-4 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {filtered.map((p) => (
              <tr key={p.id} className="hover:bg-neutral-50/70 dark:hover:bg-neutral-900/40">
                <td className="py-3 px-4">
                  <div className="flex items-center gap-3">
                    <SafeImage src={p.images[0]} alt={p.name} className="h-9 w-9 rounded object-cover bg-neutral-100 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium text-neutral-950 dark:text-white truncate max-w-[220px]">{p.name}</div>
                      <div className="text-xs text-neutral-500">{p.brand}</div>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-4 font-mono text-xs text-neutral-500">{p.sku}</td>
                <td className="py-3 px-4 capitalize text-neutral-600 dark:text-neutral-400">{p.category}</td>
                <td className="py-3 px-4 text-right font-medium tabular-nums">{formatINR(p.price)}</td>
                <td className={cn('py-3 px-4 text-right font-medium tabular-nums', p.stock === 0 ? 'text-red-600' : p.stock <= 6 ? 'text-amber-600' : '')}>
                  {p.stock}
                </td>
                <td className="py-3 px-4 text-xs">{p.published ? 'Published' : 'Draft'}</td>
                <td className="py-3 px-4 text-right">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditing(p)}
                      aria-label={`Edit ${p.name}`}
                      className="p-1.5 text-neutral-500 hover:text-[#0066FF] cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id, p.name)}
                      aria-label={`Delete ${p.name}`}
                      className="p-1.5 text-neutral-500 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function HeroSlidesPanel({
  slides,
  onChange,
}: {
  slides: HeroSlide[];
  onChange: (next: HeroSlide[]) => void;
}) {
  const [draft, setDraft] = useState<Partial<HeroSlide> | null>(null);

  const sorted = [...slides].sort((a, b) => a.order - b.order);

  const move = async (idx: number, dir: -1 | 1) => {
    const swap = idx + dir;
    if (swap < 0 || swap >= sorted.length) return;
    const copy = [...sorted];
    [copy[idx], copy[swap]] = [copy[swap], copy[idx]];
    const updated = copy.map((s, i) => ({ ...s, order: i + 1 }));
    onChange(updated);
    await Promise.all([saveHeroSlide(updated[idx]), saveHeroSlide(updated[swap])]);
    toast.success('Carousel order updated.');
  };

  const toggleActive = async (slide: HeroSlide) => {
    const next = { ...slide, active: !slide.active };
    await saveHeroSlide(next);
    onChange(slides.map((s) => (s.id === slide.id ? next : s)));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft?.title) return;
    const id = sanitizeId(draft.id || draft.title);
    const rec: HeroSlide = {
      id,
      title: draft.title,
      subtitle: draft.subtitle || '',
      badge: draft.badge || '',
      image: draft.image || MEDIA.smartphone,
      ctaPrimaryLabel: draft.ctaPrimaryLabel || 'Shop Now',
      ctaPrimaryTarget: draft.ctaPrimaryTarget || 'all',
      ctaSecondaryLabel: draft.ctaSecondaryLabel || 'Explore',
      ctaSecondaryTarget: draft.ctaSecondaryTarget || 'all',
      theme: draft.theme || 'dark',
      order: draft.order ?? slides.length + 1,
      active: draft.active ?? true,
    };
    await saveHeroSlide(rec);
    const exists = slides.some((s) => s.id === id);
    onChange(exists ? slides.map((s) => (s.id === id ? rec : s)) : [...slides, rec]);
    setDraft(null);
    toast.success('Hero slide saved.');
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <p className="text-sm text-neutral-500">
          Add, edit, reorder, or deactivate homepage carousel slides.
        </p>
        <Button
          variant="primary"
          size="sm"
          onClick={() =>
            setDraft({
              title: '',
              subtitle: '',
              badge: 'Featured Release',
              image: MEDIA.smartphone,
              ctaPrimaryLabel: 'Shop Now',
              ctaPrimaryTarget: 'smartphones',
              ctaSecondaryLabel: 'Explore Collection',
              ctaSecondaryTarget: 'all',
              theme: 'dark',
              active: true,
            })
          }
        >
          <Plus className="h-4 w-4" />
          Add slide
        </Button>
      </div>

      {draft && (
        <form onSubmit={handleSave} className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input required placeholder="Slide headline" value={draft.title || ''} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            <Input placeholder="Badge text" value={draft.badge || ''} onChange={(e) => setDraft({ ...draft, badge: e.target.value })} />
          </div>
          <Textarea placeholder="Short description" value={draft.subtitle || ''} onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })} />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input placeholder="Background image URL" value={draft.image || ''} onChange={(e) => setDraft({ ...draft, image: e.target.value })} />
            <Input placeholder="Primary CTA label" value={draft.ctaPrimaryLabel || ''} onChange={(e) => setDraft({ ...draft, ctaPrimaryLabel: e.target.value })} />
            <Select value={draft.theme || 'dark'} onChange={(e) => setDraft({ ...draft, theme: e.target.value as 'dark' | 'light' })}>
              <option value="dark">Dark backdrop (white text)</option>
              <option value="light">Light backdrop (dark text)</option>
            </Select>
          </div>
          <div className="flex gap-2">
            <Button type="submit" variant="primary" size="sm">Save slide</Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setDraft(null)}>Cancel</Button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {sorted.map((s, idx) => (
          <div key={s.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-4 flex flex-col sm:flex-row sm:items-center gap-4">
            <SafeImage src={s.image} alt={s.title} className="h-20 w-36 rounded-lg object-cover bg-neutral-100 shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-xs text-neutral-500">Order {s.order} · {s.active ? 'Active' : 'Inactive'} · {s.theme}</div>
              <div className="font-semibold text-neutral-950 dark:text-white truncate">{s.title}</div>
              <div className="text-xs text-neutral-500 line-clamp-1">{s.subtitle}</div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button type="button" onClick={() => move(idx, -1)} className="p-1.5 text-neutral-500 hover:text-neutral-950 cursor-pointer" aria-label="Move up"><ArrowUp className="h-4 w-4" /></button>
              <button type="button" onClick={() => move(idx, 1)} className="p-1.5 text-neutral-500 hover:text-neutral-950 cursor-pointer" aria-label="Move down"><ArrowDown className="h-4 w-4" /></button>
              <Button variant="outline" size="sm" onClick={() => toggleActive(s)}>{s.active ? 'Disable' : 'Enable'}</Button>
              <button type="button" onClick={() => setDraft(s)} className="p-1.5 text-neutral-500 hover:text-[#0066FF] cursor-pointer"><Pencil className="h-4 w-4" /></button>
              <button
                type="button"
                onClick={async () => {
                  await removeHeroSlide(s.id);
                  onChange(slides.filter((x) => x.id !== s.id));
                  toast.success('Slide deleted.');
                }}
                className="p-1.5 text-neutral-500 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CategoriesPanel({ categories, onChange }: { categories: Category[]; onChange: (c: Category[]) => void }) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  return (
    <div className="space-y-6">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const id = sanitizeId(name);
          const rec: Category = { id, name: name.trim(), slug: id, description: desc.trim(), image: MEDIA.smartphone, order: categories.length + 1 };
          await saveCategory(rec);
          onChange([...categories, rec]);
          setName('');
          setDesc('');
          toast.success('Category added.');
        }}
        className="flex flex-wrap gap-3"
      >
        <Input required placeholder="Category name" value={name} onChange={(e) => setName(e.target.value)} className="max-w-xs" />
        <Input placeholder="Short description" value={desc} onChange={(e) => setDesc(e.target.value)} className="flex-1 min-w-[200px]" />
        <Button type="submit" variant="primary" size="sm">Add category</Button>
      </form>
      <div className="divide-y divide-neutral-200 dark:divide-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-800">
        {categories.map((c) => (
          <div key={c.id} className="p-4 flex items-center justify-between gap-4 text-sm">
            <div>
              <div className="font-semibold">{c.name}</div>
              <div className="text-xs text-neutral-500">{c.description}</div>
            </div>
            <button
              type="button"
              onClick={async () => {
                await removeCategory(c.id);
                onChange(categories.filter((x) => x.id !== c.id));
                toast.success('Category removed.');
              }}
              className="text-neutral-400 hover:text-red-600 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BrandsPanel({ brands, onChange }: { brands: Brand[]; onChange: (b: Brand[]) => void }) {
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  return (
    <div className="space-y-6">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const id = sanitizeId(name);
          const rec: Brand = { id, name: name.trim(), tagline: tagline.trim(), featured: true };
          await saveBrand(rec);
          onChange([...brands, rec]);
          setName('');
          setTagline('');
          toast.success('Brand added.');
        }}
        className="flex flex-wrap gap-3"
      >
        <Input required placeholder="Brand name" value={name} onChange={(e) => setName(e.target.value)} className="max-w-xs" />
        <Input placeholder="Tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} className="flex-1 min-w-[200px]" />
        <Button type="submit" variant="primary" size="sm">Add brand</Button>
      </form>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {brands.map((b) => (
          <div key={b.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-4 flex items-center justify-between">
            <div>
              <div className="font-semibold text-sm">{b.name}</div>
              <div className="text-xs text-neutral-500">{b.tagline}</div>
            </div>
            <button
              type="button"
              onClick={async () => {
                await removeBrand(b.id);
                onChange(brands.filter((x) => x.id !== b.id));
                toast.success('Brand deleted.');
              }}
              className="text-neutral-400 hover:text-red-600 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CouponsPanel({ coupons, onChange }: { coupons: Coupon[]; onChange: (c: Coupon[]) => void }) {
  const [code, setCode] = useState('');
  const [type, setType] = useState<'percentage' | 'fixed'>('percentage');
  const [value, setValue] = useState(10);
  const [minPurchase, setMinPurchase] = useState(5000);
  const [maxDiscount, setMaxDiscount] = useState(5000);

  return (
    <div className="space-y-6">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const clean = code.trim().toUpperCase();
          const rec: Coupon = {
            id: clean,
            code: clean,
            type,
            value: Number(value),
            minPurchase: Number(minPurchase),
            maxDiscount: Number(maxDiscount),
            usageLimit: 500,
            usedCount: 0,
            expiresAt: '2027-12-31T23:59:59.000Z',
            active: true,
          };
          await saveCoupon(rec);
          onChange([...coupons.filter((c) => c.id !== clean), rec]);
          setCode('');
          toast.success(`Coupon ${clean} saved.`);
        }}
        className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-4 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
      >
        <Input required placeholder="CODE" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="font-mono" />
        <Select value={type} onChange={(e) => setType(e.target.value as 'percentage' | 'fixed')}>
          <option value="percentage">% Percentage</option>
          <option value="fixed">₹ Fixed</option>
        </Select>
        <Input type="number" required placeholder="Value" value={value} onChange={(e) => setValue(Number(e.target.value))} />
        <Input type="number" required placeholder="Min order" value={minPurchase} onChange={(e) => setMinPurchase(Number(e.target.value))} />
        <Input type="number" required placeholder="Max disc." value={maxDiscount} onChange={(e) => setMaxDiscount(Number(e.target.value))} />
        <Button type="submit" variant="primary" size="sm">Create coupon</Button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
        <table className="w-full min-w-[600px] text-sm">
          <thead className="border-b border-neutral-200 bg-neutral-50 text-xs text-neutral-500 dark:border-neutral-800 dark:bg-neutral-900/50">
            <tr>
              <th className="py-3 px-4 text-left font-medium">Code</th>
              <th className="py-3 px-4 text-left font-medium">Discount</th>
              <th className="py-3 px-4 text-right font-medium">Min purchase</th>
              <th className="py-3 px-4 text-right font-medium">Used</th>
              <th className="py-3 px-4 text-left font-medium">Status</th>
              <th className="py-3 px-4 text-right font-medium">Remove</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {coupons.map((cp) => (
              <tr key={cp.id}>
                <td className="py-3 px-4 font-mono font-semibold">{cp.code}</td>
                <td className="py-3 px-4">{cp.type === 'percentage' ? `${cp.value}% (up to ${formatINR(cp.maxDiscount)})` : formatINR(cp.value)}</td>
                <td className="py-3 px-4 text-right tabular-nums">{formatINR(cp.minPurchase)}</td>
                <td className="py-3 px-4 text-right tabular-nums">{cp.usedCount} / {cp.usageLimit}</td>
                <td className="py-3 px-4 text-xs">{cp.active ? 'Active' : 'Inactive'}</td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={async () => {
                      await removeCoupon(cp.id);
                      onChange(coupons.filter((x) => x.id !== cp.id));
                      toast.success('Coupon deleted.');
                    }}
                    className="text-neutral-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
