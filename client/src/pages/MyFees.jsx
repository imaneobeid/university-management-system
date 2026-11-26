import { useEffect, useState } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { downloadVoucher } from '../utils/download';
import { CURRENCY, money } from '../utils/money';
import { monthLabel } from '../utils/dates';

const statusOf = (f) => (f.status === 'paid' ? 'paid' : f.overdue ? 'overdue' : 'unpaid');
const fmtCard = (v) => v.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim();
const fmtExpiry = (v) => {
  const d = v.replace(/\D/g, '').slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};
const EMPTY_CARD = { cardholder: '', cardNumber: '', expiry: '', cvv: '' };

// Student: own fees. Parent: each child's fees. Both can pay online and download vouchers.
export default function MyFees() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [paying, setPaying] = useState(null); // the voucher being paid
  const [card, setCard] = useState(EMPTY_CARD);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => api.get('/fees/my').then((res) => setItems(res.data));
  useEffect(() => {
    load().finally(() => setLoaded(true));
  }, []);

  const startPay = (fee, studentName) => {
    setError('');
    setMsg('');
    setCard(EMPTY_CARD);
    setPaying({ ...fee, studentName });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submitPay = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post(`/fees/${paying.id}/pay`, card);
      setMsg(`Payment successful. ${paying.title} for ${paying.studentName} is now paid (reference ${data.transactionId}).`);
      setPaying(null);
      setCard(EMPTY_CARD);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Payment failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Fees</h1>
      <p className="muted">{user.role === 'parent' ? "Your children's fee vouchers" : 'Your fee vouchers'}</p>

      {msg && <div className="success">{msg}</div>}

      {paying && (
        <form className="card pay-panel" onSubmit={submitPay} autoComplete="off">
          <h3 style={{ margin: 0 }}>
            Pay {CURRENCY} {money(paying.amount)}
          </h3>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            {paying.title} • {monthLabel(paying.month)} • {paying.studentName} • {paying.voucherNo}
          </p>
          <div className="demo-note">
            Demo payment: no real money is charged. Use card <strong>4242 4242 4242 4242</strong>, any future expiry and
            any 3-digit code. (<strong>4000 0000 0000 0002</strong> is declined.)
          </div>
          {error && <div className="alert">{error}</div>}
          <label>Cardholder name</label>
          <input value={card.cardholder} onChange={(e) => setCard({ ...card, cardholder: e.target.value })} required />
          <label>Card number</label>
          <input
            inputMode="numeric"
            placeholder="4242 4242 4242 4242"
            value={card.cardNumber}
            onChange={(e) => setCard({ ...card, cardNumber: fmtCard(e.target.value) })}
            required
          />
          <div className="two-inputs">
            <div>
              <label>Expiry (MM/YY)</label>
              <input
                inputMode="numeric"
                placeholder="12/30"
                value={card.expiry}
                onChange={(e) => setCard({ ...card, expiry: fmtExpiry(e.target.value) })}
                required
              />
            </div>
            <div>
              <label>Security code</label>
              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={4}
                placeholder="123"
                value={card.cvv}
                onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, '') })}
                required
              />
            </div>
          </div>
          <div className="row-actions" style={{ marginTop: 16 }}>
            <button className="btn" disabled={busy}>
              {busy ? 'Processing...' : `Pay ${CURRENCY} ${money(paying.amount)}`}
            </button>
            <button type="button" className="btn cancel" onClick={() => setPaying(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {loaded && items.length === 0 && (
        <div className="card muted">
          {user.role === 'parent' ? 'No children are linked to your account yet.' : 'No student record found.'}
        </div>
      )}

      {items.map((it) => (
        <div className="card" key={it.studentId}>
          <h3 style={{ margin: 0 }}>{it.name}</h3>
          <p className="muted" style={{ margin: '2px 0 0' }}>{it.className}</p>
          <div className="chips">
            <span className="chip">Billed: {CURRENCY} {money(it.summary.billed)}</span>
            <span className="chip">Paid: {CURRENCY} {money(it.summary.paid)}</span>
            <span className={`chip ${it.summary.outstanding > 0 ? 'pct-low' : ''}`}>
              Outstanding: {CURRENCY} {money(it.summary.outstanding)}
            </span>
          </div>
          {it.fees.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>No fee vouchers yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Voucher</th>
                    <th>Month</th>
                    <th>Fee</th>
                    <th>Amount</th>
                    <th>Due</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {it.fees.map((f) => (
                    <tr key={f.id}>
                      <td>{f.voucherNo}</td>
                      <td>{monthLabel(f.month)}</td>
                      <td>{f.title}</td>
                      <td>{money(f.amount)}</td>
                      <td>{f.dueDate}</td>
                      <td>
                        <span className={`badge ${statusOf(f)}`}>{statusOf(f)}</span>
                        {f.status === 'paid' && (
                          <div className="pay-meta">
                            {f.paymentMethod === 'card' ? `Card •••• ${f.cardLast4}` : 'Cash (office)'} • {f.paidDate}
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="row-actions">
                          {f.status !== 'paid' && (
                            <button className="btn paid-btn" onClick={() => startPay(f, it.name)}>
                              Pay now
                            </button>
                          )}
                          <button
                            className="btn edit"
                            onClick={() => downloadVoucher(f.id, `fee-voucher-${f.voucherNo}.pdf`)}
                          >
                            {f.status === 'paid' ? 'Receipt' : 'PDF'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ))}
    </>
  );
}
