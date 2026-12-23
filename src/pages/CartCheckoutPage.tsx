import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, Tag, MapPin, Plus, ShieldCheck, CheckCircle2, CreditCard, Smartphone, Building2, Banknote, ShoppingBag } from 'lucide-react';
import { api, formatCurrency } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { FashionImage } from '../components/FashionImage';

export const CartCheckoutPage: React.FC = () => {
  const { user, setCartCount, refreshBadges } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [cart, setCart] = useState<any>({ items: [], summary: {} });
  const [addresses, setAddresses] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [selectedAddrId, setSelectedAddrId] = useState<number | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'debit_card' | 'credit_card' | 'net_banking' | 'cod'>('upi');
  const [upiId, setUpiId] = useState('');
  const [bankName, setBankName] = useState('HDFC Bank');
  const [cardBrandHint, setCardBrandHint] = useState('VISA •••• (Tokenized Demo)');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [newAddr, setNewAddr] = useState({
    label: 'Home', full_name: user?.name || '', phone: user?.phone || '',
    line1: '', line2: '', city: '', state: '', postal_code: '', is_default: true,
  });
  const [confirmedOrder, setConfirmedOrder] = useState<any | null>(null);

  const loadData = async (couponCode = appliedCoupon) => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const [cRes, aRes, cpRes] = await Promise.all([
        api.get(`/customer/cart${couponCode ? `?coupon=${encodeURIComponent(couponCode)}` : ''}`),
        api.get('/customer/addresses'),
        api.get('/catalog/coupons/active'),
      ]);
      setCart(cRes);
      setCartCount(cRes.itemCount || 0);
      setAddresses(aRes.addresses || []);
      setCoupons(cpRes.coupons || []);
      if (!selectedAddrId && aRes.addresses?.length) {
        const def = aRes.addresses.find((a: any) => a.is_default) || aRes.addresses[0];
        setSelectedAddrId(def.id);
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData('');
  }, [user]);

  const updateQty = async (itemId: number, qty: number) => {
    try {
      const res = await api.put(`/customer/cart/${itemId}`, { quantity: qty, coupon: appliedCoupon });
      setCart(res);
      setCartCount(res.itemCount || 0);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const removeItem = async (itemId: number) => {
    try {
      const res = await api.del(`/customer/cart/${itemId}${appliedCoupon ? `?coupon=${encodeURIComponent(appliedCoupon)}` : ''}`);
      setCart(res);
      setCartCount(res.itemCount || 0);
      toast.info('Item removed from bag');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const applyCoupon = async (codeToApply?: string) => {
    const code = (codeToApply ?? couponInput).trim().toUpperCase();
    if (!code) return;
    try {
      const res = await api.post('/customer/coupons/validate', { code });
      setAppliedCoupon(res.summary.couponCode);
      setCouponInput(res.summary.couponCode);
      await loadData(res.summary.couponCode);
      toast.success(res.message);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const saveNewAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/customer/addresses', newAddr);
      setAddresses((prev) => [res.address, ...prev]);
      setSelectedAddrId(res.address.id);
      setShowAddrForm(false);
      toast.success('Delivery address saved');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const loadRazorpayScript = () =>
    new Promise<boolean>((resolve) => {
      if ((window as any).Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const handlePlaceOrder = async () => {
    if (!selectedAddrId) {
      toast.error('Please add and select a delivery address.');
      return;
    }
    setPlacing(true);
    try {
      let payment_reference: any = undefined;
      if (paymentMethod !== 'cod') {
        const payInit = await api.post('/customer/payments/create-order', { coupon_code: appliedCoupon });
        // Note: NEVER collect or transmit raw card numbers / CVV!
        const label =
          paymentMethod === 'upi'
            ? `UPI${upiId ? ` (${upiId})` : ''}`
            : paymentMethod === 'net_banking'
            ? `Net Banking (${bankName})`
            : `${paymentMethod === 'credit_card' ? 'Credit' : 'Debit'} Card (${cardBrandHint})`;

        if (payInit.gateway === 'razorpay') {
          const loaded = await loadRazorpayScript();
          if (!loaded) {
            throw new Error('Could not load Razorpay Checkout SDK. Check your network connection.');
          }
          const rzResp: any = await new Promise((resolve, reject) => {
            const rz = new (window as any).Razorpay({
              key: payInit.keyId,
              amount: payInit.amountPaise,
              currency: payInit.currency || 'INR',
              name: 'StyleLane',
              description: 'Luxury Fashion Checkout',
              order_id: payInit.gatewayOrderId,
              prefill: {
                name: user?.name || '',
                email: user?.email || '',
                contact: user?.phone || '',
              },
              theme: { color: '#111111' },
              handler: (response: any) => resolve(response),
              modal: { ondismiss: () => reject(new Error('Payment cancelled by user.')) },
            });
            rz.on('payment.failed', (resp: any) => reject(new Error(resp?.error?.description || 'Payment failed.')));
            rz.open();
          });
          payment_reference = {
            gateway: 'razorpay',
            gateway_order_id: rzResp.razorpay_order_id || payInit.gatewayOrderId,
            gateway_payment_id: rzResp.razorpay_payment_id,
            razorpay_signature: rzResp.razorpay_signature,
            method_label: label,
          };
        } else {
          payment_reference = {
            gateway: payInit.gateway,
            gateway_order_id: payInit.gatewayOrderId,
            gateway_payment_id: `pay_SL_${Date.now().toString(36).toUpperCase()}`,
            method_label: label,
          };
        }
      }

      const res = await api.post('/customer/orders', {
        address_id: selectedAddrId,
        payment_method: paymentMethod,
        coupon_code: appliedCoupon,
        notes,
        payment_reference,
      });
      setConfirmedOrder(res.order);
      setCartCount(0);
      refreshBadges();
      toast.success(`Order ${res.order.order_number} confirmed!`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setPlacing(false);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <ShoppingBag className="mx-auto h-12 w-12 text-gold-dark" />
        <h1 className="mt-4 font-serif text-3xl font-bold">Your Shopping Bag</h1>
        <p className="mt-2 text-sm text-obsidian/60">Sign in to view your saved items, apply coupons, and check out securely.</p>
        <Link to="/login" state={{ from: '/cart' }} className="btn-primary mt-6">Sign In to Continue</Link>
      </div>
    );
  }

  if (confirmedOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14">
        <div className="rounded-md border border-gold/50 bg-white p-8 text-center shadow-luxury">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <p className="section-kicker">Order Confirmed</p>
          <h1 className="mt-1 font-serif text-3xl font-bold text-obsidian">Thank You for Your Order!</h1>
          <p className="mt-2 text-sm text-obsidian/65">
            Your StyleLane order has been placed and inventory has been reserved in real time.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3 rounded-sm border border-sand bg-ivory p-4 text-left text-xs sm:grid-cols-3">
            <div>
              <p className="text-obsidian/50 uppercase">Order ID</p>
              <p className="font-mono font-bold text-obsidian">{confirmedOrder.order_number}</p>
            </div>
            <div>
              <p className="text-obsidian/50 uppercase">Tracking</p>
              <p className="font-mono font-semibold text-obsidian">{confirmedOrder.tracking_number}</p>
            </div>
            <div>
              <p className="text-obsidian/50 uppercase">Total Paid</p>
              <p className="font-bold text-gold-dark">{formatCurrency(confirmedOrder.total_amount)}</p>
            </div>
          </div>

          <div className="mt-6 space-y-2 text-left">
            {(confirmedOrder.items || []).map((i: any) => (
              <div key={i.id} className="flex items-center justify-between border-b border-sand py-2 text-xs">
                <span><strong>{i.quantity}×</strong> {i.product_name} ({i.color}/{i.size})</span>
                <span className="font-semibold">{formatCurrency(i.total_price)}</span>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/account/orders" className="btn-primary">Track Order</Link>
            <Link to="/shop" className="btn-gold">Continue Shopping</Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-obsidian/60">Loading shopping bag…</div>;
  }

  const items = cart.items || [];
  const s = cart.summary || {};

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <ShoppingBag className="mx-auto h-14 w-14 text-sand-deep" />
        <h1 className="mt-4 font-serif text-3xl font-bold text-obsidian">Your Bag is Empty</h1>
        <p className="mt-2 text-sm text-obsidian/60">Discover curated menswear, timeless sarees, and luxury essentials.</p>
        <Link to="/shop" className="btn-gold mt-6 px-8 py-3">Explore Collections</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-sand pb-5">
        <p className="section-kicker">Secure Checkout</p>
        <h1 className="mt-1 font-serif text-3xl font-bold text-obsidian">Shopping Bag &amp; Checkout</h1>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-7 space-y-6">
          {/* Bag Items */}
          <div className="rounded-md border border-sand bg-white p-5 shadow-card">
            <h2 className="font-serif text-xl font-semibold text-obsidian mb-4">
              Bag Items ({cart.itemCount})
            </h2>
            <div className="divide-y divide-sand">
              {items.map((item: any) => (
                <div key={item.cart_item_id} className="flex gap-4 py-4">
                  <Link to={`/product/${item.slug}`} className="h-28 w-22 shrink-0 overflow-hidden rounded-sm bg-ivory-warm">
                    <FashionImage src={item.image_url} alt={item.name} brand={item.brand} className="h-28 w-20 object-cover" />
                  </Link>
                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-gold-dark">{item.brand}</p>
                        <Link to={`/product/${item.slug}`} className="text-sm font-semibold text-obsidian hover:text-gold-dark line-clamp-1">
                          {item.name}
                        </Link>
                        <p className="text-xs text-obsidian/55">{item.color} · Size {item.size} · Stock: {item.stock_qty}</p>
                      </div>
                      <button onClick={() => removeItem(item.cart_item_id)} className="text-obsidian/40 hover:text-red-600 p-1">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center rounded-sm border border-sand-deep">
                        <button onClick={() => updateQty(item.cart_item_id, Math.max(1, item.quantity - 1))} className="px-2.5 py-1 text-xs font-bold hover:bg-ivory-warm">−</button>
                        <span className="w-8 text-center text-xs font-semibold">{item.quantity}</span>
                        <button onClick={() => updateQty(item.cart_item_id, Math.min(item.stock_qty, item.quantity + 1))} className="px-2.5 py-1 text-xs font-bold hover:bg-ivory-warm">+</button>
                      </div>
                      <span className="text-sm font-bold text-obsidian">{formatCurrency(item.line_total)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Delivery Address */}
          <div className="rounded-md border border-sand bg-white p-5 shadow-card">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-obsidian">
                <MapPin className="h-5 w-5 text-gold-dark" /> Delivery Address
              </h2>
              <button onClick={() => setShowAddrForm(!showAddrForm)} className="inline-flex items-center gap-1 text-xs font-semibold text-gold-dark hover:underline">
                <Plus className="h-3.5 w-3.5" /> Add New
              </button>
            </div>

            {showAddrForm && (
              <form onSubmit={saveNewAddress} className="mb-4 grid grid-cols-1 gap-3 rounded-sm border border-gold/40 bg-ivory p-4 sm:grid-cols-2">
                <input required className="input-luxury py-2 text-xs" placeholder="Label (Home / Work)" value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} />
                <input required className="input-luxury py-2 text-xs" placeholder="Full Name" value={newAddr.full_name} onChange={(e) => setNewAddr({ ...newAddr, full_name: e.target.value })} />
                <input required className="input-luxury py-2 text-xs" placeholder="Phone Number" value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })} />
                <input required className="input-luxury py-2 text-xs" placeholder="Postal Code" value={newAddr.postal_code} onChange={(e) => setNewAddr({ ...newAddr, postal_code: e.target.value })} />
                <input required className="input-luxury py-2 text-xs sm:col-span-2" placeholder="Street Address Line 1" value={newAddr.line1} onChange={(e) => setNewAddr({ ...newAddr, line1: e.target.value })} />
                <input className="input-luxury py-2 text-xs sm:col-span-2" placeholder="Apartment / Landmark (optional)" value={newAddr.line2} onChange={(e) => setNewAddr({ ...newAddr, line2: e.target.value })} />
                <input required className="input-luxury py-2 text-xs" placeholder="City" value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} />
                <input required className="input-luxury py-2 text-xs" placeholder="State" value={newAddr.state} onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })} />
                <div className="flex gap-2 sm:col-span-2">
                  <button type="submit" className="btn-primary py-2 text-xs">Save Address</button>
                  <button type="button" onClick={() => setShowAddrForm(false)} className="btn-outline py-2 text-xs">Cancel</button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {addresses.map((a) => (
                <label
                  key={a.id}
                  className={`cursor-pointer rounded-sm border p-3.5 text-xs transition ${
                    selectedAddrId === a.id ? 'border-obsidian bg-gold-soft/40 ring-1 ring-obsidian' : 'border-sand hover:border-gold'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase tracking-wider text-obsidian">{a.label}</span>
                    <input
                      type="radio"
                      checked={selectedAddrId === a.id}
                      onChange={() => setSelectedAddrId(a.id)}
                      className="accent-obsidian"
                    />
                  </div>
                  <p className="mt-1 font-semibold text-obsidian">{a.full_name}</p>
                  <p className="text-obsidian/65">{a.line1}{a.line2 ? `, ${a.line2}` : ''}</p>
                  <p className="text-obsidian/65">{a.city}, {a.state} — {a.postal_code}</p>
                  <p className="mt-1 text-obsidian/55">{a.phone}</p>
                </label>
              ))}
              {addresses.length === 0 && !showAddrForm && (
                <p className="text-xs text-obsidian/60">No saved addresses yet. Click “Add New” above to continue.</p>
              )}
            </div>
          </div>

          {/* Payment Method */}
          <div className="rounded-md border border-sand bg-white p-5 shadow-card">
            <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-obsidian mb-4">
              <ShieldCheck className="h-5 w-5 text-gold-dark" /> Payment Method
            </h2>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {[
                ['upi', 'UPI', Smartphone],
                ['credit_card', 'Credit Card', CreditCard],
                ['debit_card', 'Debit Card', CreditCard],
                ['net_banking', 'Net Banking', Building2],
                ['cod', 'Cash on Delivery', Banknote],
              ].map(([id, label, Icon]: any) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMethod(id)}
                  className={`flex items-center gap-2 rounded-sm border px-3 py-2.5 text-xs font-semibold transition ${
                    paymentMethod === id
                      ? 'border-obsidian bg-obsidian text-gold-light'
                      : 'border-sand-deep bg-white text-obsidian hover:border-gold'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-4 rounded-sm border border-sand bg-ivory p-3.5 text-xs">
              {paymentMethod === 'upi' && (
                <input
                  className="input-luxury py-2 text-xs"
                  placeholder="Enter UPI ID (optional in test mode, e.g. name@okaxis)"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                />
              )}
              {(paymentMethod === 'credit_card' || paymentMethod === 'debit_card') && (
                <div className="space-y-2">
                  <p className="text-obsidian/70">
                    Secured via Razorpay tokenization. <strong>Card numbers and CVV are never stored or entered into StyleLane servers.</strong>
                  </p>
                  <select className="input-luxury py-2 text-xs" value={cardBrandHint} onChange={(e) => setCardBrandHint(e.target.value)}>
                    <option>VISA •••• (Tokenized Demo)</option>
                    <option>Mastercard •••• (Tokenized Demo)</option>
                    <option>RuPay •••• (Tokenized Demo)</option>
                  </select>
                </div>
              )}
              {paymentMethod === 'net_banking' && (
                <select className="input-luxury py-2 text-xs" value={bankName} onChange={(e) => setBankName(e.target.value)}>
                  <option>HDFC Bank</option>
                  <option>ICICI Bank</option>
                  <option>State Bank of India</option>
                  <option>Axis Bank</option>
                  <option>Kotak Mahindra Bank</option>
                </select>
              )}
              {paymentMethod === 'cod' && (
                <p className="text-obsidian/70">Pay by cash or UPI directly to the courier upon delivery.</p>
              )}
            </div>

            <input
              className="input-luxury mt-3 py-2 text-xs"
              placeholder="Optional delivery note (e.g., Call before arrival)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        {/* RIGHT COLUMN: SUMMARY */}
        <div className="lg:col-span-5">
          <div className="sticky top-28 rounded-md border border-sand bg-white p-6 shadow-luxury">
            <h2 className="font-serif text-xl font-bold text-obsidian">Order Summary</h2>

            {/* Coupon */}
            <div className="mt-4">
              <div className="flex gap-2">
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Enter coupon code"
                  className="input-luxury py-2 text-xs uppercase font-mono"
                />
                <button onClick={() => applyCoupon()} className="btn-outline px-4 py-2 text-xs">
                  Apply
                </button>
              </div>
              {appliedCoupon && (
                <p className="mt-1.5 text-xs font-semibold text-emerald-700">
                  ✓ Coupon {appliedCoupon} applied (−{formatCurrency(s.discountAmount)})
                </p>
              )}
              {coupons.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {coupons.slice(0, 3).map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => applyCoupon(c.code)}
                      className="inline-flex items-center gap-1 rounded-sm border border-gold/40 bg-gold-soft px-2 py-0.5 text-[10px] font-mono font-bold text-gold-dark hover:bg-gold hover:text-obsidian transition"
                    >
                      <Tag className="h-2.5 w-2.5" /> {c.code}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5 space-y-2.5 border-t border-sand pt-4 text-sm">
              <div className="flex justify-between text-obsidian/75">
                <span>Subtotal</span>
                <span>{formatCurrency(s.subtotal)}</span>
              </div>
              {s.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Discount ({appliedCoupon})</span>
                  <span>−{formatCurrency(s.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-obsidian/75">
                <span>Delivery Charge</span>
                <span>{s.deliveryCharge === 0 ? <strong className="text-emerald-700">FREE</strong> : formatCurrency(s.deliveryCharge)}</span>
              </div>
              <div className="flex justify-between text-obsidian/75">
                <span>Tax / GST ({s.taxRatePercent || 12}%)</span>
                <span>{formatCurrency(s.taxAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-sand pt-3 text-lg font-bold text-obsidian">
                <span>Total Payable</span>
                <span>{formatCurrency(s.totalAmount)}</span>
              </div>
            </div>

            <button
              onClick={handlePlaceOrder}
              disabled={placing}
              className="btn-gold mt-6 w-full py-3.5 text-xs font-bold uppercase tracking-[0.18em]"
            >
              {placing ? 'Processing Order…' : `Place Order · ${formatCurrency(s.totalAmount)}`}
            </button>
            <p className="mt-3 text-center text-[11px] text-obsidian/50">
              Instant stock validation · Safe encrypted checkout · Easy 14-day returns
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
