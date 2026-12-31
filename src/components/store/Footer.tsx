import { MessageCircle } from 'lucide-react';
import { useStore } from '../../store/useStore';
import type { StoreSettings } from '../../types';

export function Footer({ settings }: { settings: StoreSettings }) {
  const { navigate } = useStore();
  const waHref = `https://wa.me/${(settings.whatsappNumber || '919820012345').replace(/[^0-9]/g, '')}?text=${encodeURIComponent('Hi Voltra Support, I need assistance with an order or product.')}`;

  return (
    <footer className="border-t border-neutral-200/80 bg-white text-neutral-700 dark:border-neutral-800/80 dark:bg-[#09090B] dark:text-neutral-300">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-2 md:grid-cols-12 gap-10">
        <div className="col-span-2 md:col-span-4 pr-4">
          <div className="font-display text-2xl font-bold tracking-tight text-neutral-950 dark:text-white">
            {settings.storeName || 'Voltra'}
          </div>
          <p className="mt-3.5 max-w-xs text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
            Direct authorized retail for flagship smartphones, studio laptops, reference audio, next-gen gaming, and calm connected living.
          </p>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex h-9 items-center gap-2 rounded-full border border-neutral-200 px-4 text-xs font-semibold text-neutral-950 hover:border-[#0066FF] hover:text-[#0066FF] dark:border-neutral-800 dark:text-white dark:hover:border-blue-400 dark:hover:text-blue-400 transition-colors"
          >
            <MessageCircle className="h-3.5 w-3.5 text-[#0066FF]" />
            WhatsApp Support
          </a>
        </div>

        <div className="md:col-span-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-neutral-500 dark:text-neutral-400 mb-4">
            Shop
          </h3>
          <ul className="space-y-2.5 text-sm">
            {[
              ['Smartphones', 'smartphones'],
              ['Laptops', 'laptops'],
              ['Tablets', 'tablets'],
              ['Audio', 'audio'],
              ['Gaming', 'gaming'],
              ['Smartwatches', 'smartwatches'],
            ].map(([label, cat]) => (
              <li key={cat}>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'catalog', category: cat })}
                  className="text-neutral-600 hover:text-[#0066FF] dark:text-neutral-400 dark:hover:text-white transition-colors cursor-pointer"
                >
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="md:col-span-3">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-neutral-500 dark:text-neutral-400 mb-4">
            Support
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <button type="button" onClick={() => navigate({ page: 'account', tab: 'track' })} className="text-neutral-600 hover:text-[#0066FF] dark:text-neutral-400 dark:hover:text-white transition-colors cursor-pointer">
                Track Order
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate({ page: 'support', section: 'faq' })} className="text-neutral-600 hover:text-[#0066FF] dark:text-neutral-400 dark:hover:text-white transition-colors cursor-pointer">
                FAQ
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate({ page: 'support', section: 'shipping' })} className="text-neutral-600 hover:text-[#0066FF] dark:text-neutral-400 dark:hover:text-white transition-colors cursor-pointer">
                Shipping Policy
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate({ page: 'support', section: 'returns' })} className="text-neutral-600 hover:text-[#0066FF] dark:text-neutral-400 dark:hover:text-white transition-colors cursor-pointer">
                Return & Refund Policy
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate({ page: 'support', section: 'contact' })} className="text-neutral-600 hover:text-[#0066FF] dark:text-neutral-400 dark:hover:text-white transition-colors cursor-pointer">
                Contact Us
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-neutral-500 dark:text-neutral-400 mb-4">
            Company
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <button type="button" onClick={() => navigate({ page: 'support', section: 'about' })} className="text-neutral-600 hover:text-[#0066FF] dark:text-neutral-400 dark:hover:text-white transition-colors cursor-pointer">
                About Voltra
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate({ page: 'support', section: 'privacy' })} className="text-neutral-600 hover:text-[#0066FF] dark:text-neutral-400 dark:hover:text-white transition-colors cursor-pointer">
                Privacy Policy
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate({ page: 'support', section: 'terms' })} className="text-neutral-600 hover:text-[#0066FF] dark:text-neutral-400 dark:hover:text-white transition-colors cursor-pointer">
                Terms & Conditions
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate({ page: 'compare' })} className="text-neutral-600 hover:text-[#0066FF] dark:text-neutral-400 dark:hover:text-white transition-colors cursor-pointer">
                Compare Hardware
              </button>
            </li>
          </ul>
          <div className="mt-6 text-xs text-neutral-500">
            <p>{settings.supportEmail}</p>
            <p className="mt-1 font-mono tabular-nums">{settings.supportPhone}</p>
          </div>
        </div>
      </div>

      <div className="border-t border-neutral-200/80 dark:border-neutral-800/80">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <p>© {new Date().getFullYear()} {settings.storeName || 'Voltra'} Electronics Pvt. Ltd. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-3 font-medium">
            <span>Razorpay</span>
            <span className="text-neutral-300 dark:text-neutral-700">/</span>
            <span>UPI</span>
            <span className="text-neutral-300 dark:text-neutral-700">/</span>
            <span>Visa & Mastercard</span>
            <span className="text-neutral-300 dark:text-neutral-700">/</span>
            <span>NetBanking</span>
            <span className="text-neutral-300 dark:text-neutral-700">/</span>
            <span>COD</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
