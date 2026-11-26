import { useEffect, useRef, useState } from 'react';
import api from '../../api';
import { downloadVoucher } from '../../utils/download';
import { CURRENCY, money } from '../../utils/money';
import { monthLabel, thisMonth } from '../../utils/dates';

const className = (c) => `${c.name}${c.section ? ' - ' + c.section : ''}`;
const statusOf = (f) => (f.status === 'paid' ? 'paid' : f.overdue ? 'overdue' : 'unpaid');

// Admin: generate monthly vouchers per class, track payments, download PDFs
export default function Fees() {
  const [classes, setClasses] = useState([]);
  const [fees, setFees] = useState([]);
  const [filter, setFilter] = useState({ classId: '', month: thisMonth(), status: '' });
  const [gen, setGen] = useState({ classId: '', month: thisMonth(), title: 'Tuition fee', amount: '', dueDate: '' });
  const [editing, setEditing] = useState(null); // { id, title, amount, dueDate }
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const prevFees = useRef({}); // voucher id -> status at the last refresh

  useEffect(() => {
    api.get('/classes').then((res) => {
      setClasses(res.data);
      if (res.data.length) setGen((g) => ({ ...g, classId: res.data[0]._id }));
    });
  }, []);

  const load = () => {
    const params = {};
    if (filter.classId) params.class = filter.classId;
    if (filter.month) params.month = filter.month;
    if (filter.status) params.status = filter.status;
    return api.get('/fees', { params }).then((res) => {
      const before = prevFees.current;
      const justPaid = res.data.filter((f) => f.status === 'paid' && f.paymentMethod === 'card' && before[f.id] === 'unpaid');
      if (justPaid.length)
        setMsg(justPaid.map((f) => `${f.studentName} just paid ${f.title} (${f.voucherNo}) online.`).join(' '));
      prevFees.current = Object.fromEntries(res.data.map((f) => [f.id, f.status]));
      setFees(res.data);
    });
  };
  useEffect(() => {
    load();
  }, [filter]);

  // refresh by itself so payments made online appear without reloading the page
  useEffect(() => {
    const t = setInterval(() => {
      if (!document.hidden) load();
    }, 10000);
    return () => clearInterval(t);
  }, [filter]);

  const setG = (field) => (e) => setGen({ ...gen, [field]: e.target.value });
  const setF = (field) => (e) => setFilter({ ...filter, [field]: e.target.value });

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const { data } = await api.post('/fees/generate', gen);
      setMsg(`Created ${data.created} voucher(s)${data.skipped ? `, ${data.skipped} already existed` : ''}.`);
      setFilter({ classId: '', month: gen.month, status: '' });
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate vouchers');
    }
  };

  const startEdit = (f) => {
    setError('');
    setMsg('');
    setEditing({ id: f.id, title: f.title, amount: f.amount, dueDate: f.dueDate });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.put(`/fees/${editing.id}`, { title: editing.title, amount: editing.amount, dueDate: editing.dueDate });
      setEditing(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save');
    }
  };

  const handleDelete = async (f) => {
    if (!window.confirm(`Delete voucher ${f.voucherNo}?`)) return;
    await api.delete(`/fees/${f.id}`);
    if (editing?.id === f.id) setEditing(null);
    load();
  };

  const sum = (list) => list.reduce((t, f) => t + f.amount, 0);
  const billed = sum(fees);
  const collected = sum(fees.filter((f) => f.status === 'paid'));
  const outstanding = billed - collected;

  return (
    <>
      <h1>Fees</h1>
      <p className="muted">
        Generate a voucher for every student in a class. Students and parents pay online and the voucher turns
        paid here by itself, with who paid and the reference (this list refreshes every 10 seconds).
      </p>

      {classes.length === 0 && <div className="alert">Create a class with students first.</div>}
      <form className="card form-grid" onSubmit={handleGenerate}>
        <select value={gen.classId} onChange={setG('classId')} required>
          {classes.map((c) => (
            <option key={c._id} value={c._id}>
              {className(c)}
            </option>
          ))}
        </select>
        <input type="month" value={gen.month} onChange={setG('month')} required />
        <input placeholder="Fee title (e.g. Tuition fee)" value={gen.title} onChange={setG('title')} required />
        <input
          type="number"
          min="0"
          step="0.01"
          placeholder={`Amount (${CURRENCY})`}
          value={gen.amount}
          onChange={setG('amount')}
          required
        />
        <input type="date" title="Due date" value={gen.dueDate} onChange={setG('dueDate')} required />
        <button className="btn">Generate vouchers</button>
      </form>

      {error && <div className="alert">{error}</div>}
      {msg && <div className="success">{msg}</div>}

      {editing && (
        <form className="card form-grid" onSubmit={saveEdit}>
          <input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} required />
          <input
            type="number"
            min="0"
            step="0.01"
            value={editing.amount}
            onChange={(e) => setEditing({ ...editing, amount: e.target.value })}
            required
          />
          <input
            type="date"
            value={editing.dueDate}
            onChange={(e) => setEditing({ ...editing, dueDate: e.target.value })}
            required
          />
          <button className="btn">Save changes</button>
          <button type="button" className="btn cancel" onClick={() => setEditing(null)}>
            Cancel
          </button>
        </form>
      )}

      <div className="toolbar-row">
        <select value={filter.classId} onChange={setF('classId')}>
          <option value="">All classes</option>
          {classes.map((c) => (
            <option key={c._id} value={c._id}>
              {className(c)}
            </option>
          ))}
        </select>
        <input type="month" value={filter.month} onChange={setF('month')} />
        <select value={filter.status} onChange={setF('status')}>
          <option value="">All statuses</option>
          <option value="unpaid">Unpaid</option>
          <option value="paid">Paid</option>
        </select>
      </div>

      <div className="chips">
        <span className="chip">Billed: {CURRENCY} {money(billed)}</span>
        <span className="chip">Collected: {CURRENCY} {money(collected)}</span>
        <span className={`chip ${outstanding > 0 ? 'pct-low' : ''}`}>Outstanding: {CURRENCY} {money(outstanding)}</span>
      </div>

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Voucher</th>
              <th>Student</th>
              <th>Class</th>
              <th>Month</th>
              <th>Fee</th>
              <th>Amount</th>
              <th>Due</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {fees.map((f) => (
              <tr key={f.id} className={editing?.id === f.id ? 'editing' : ''}>
                <td>{f.voucherNo}</td>
                <td>
                  {f.rollNo} - {f.studentName}
                </td>
                <td>{f.className}</td>
                <td>{monthLabel(f.month)}</td>
                <td>{f.title}</td>
                <td>{money(f.amount)}</td>
                <td>{f.dueDate}</td>
                <td>
                  <span className={`badge ${statusOf(f)}`}>{statusOf(f)}</span>
                  {f.status === 'paid' && (
                    <div className="pay-meta">
                      {f.paymentMethod === 'card' ? `Card •••• ${f.cardLast4} • ${f.transactionId}` : 'Cash (office)'}
                      <br />
                      {f.paidByName ? `by ${f.paidByName} • ` : ''}
                      {f.paidDate}
                    </div>
                  )}
                </td>
                <td>
                  <div className="row-actions">
                    <button className="btn edit" onClick={() => downloadVoucher(f.id, `fee-voucher-${f.voucherNo}.pdf`)}>
                      PDF
                    </button>
                    {f.status !== 'paid' && (
                      <button className="btn edit" onClick={() => startEdit(f)}>Edit</button>
                    )}
                    <button className="btn danger" onClick={() => handleDelete(f)}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
            {fees.length === 0 && (
              <tr>
                <td colSpan="9" className="muted">No vouchers for this selection.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
