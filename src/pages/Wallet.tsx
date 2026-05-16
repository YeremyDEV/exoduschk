import { useEffect, useMemo, useState } from 'react';
import { Wallet, ArrowDownLeft, History, Zap, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../utils/supabase';
import { useLocation } from 'react-router-dom';

const WalletPage = () => {
  const { user, profile, refreshProfile } = useAuth();
  const location = useLocation();
  const [rows, setRows] = useState<any[]>([]);
  const [loadingRows, setLoadingRows] = useState(false);
  const [rowsError, setRowsError] = useState<string | null>(null);

  const [depositOpen, setDepositOpen] = useState(false);
  const [depositAmount, setDepositAmount] = useState('');
  const [depositExternalId, setDepositExternalId] = useState('');
  const [depositLoading, setDepositLoading] = useState(false);
  const [depositMsg, setDepositMsg] = useState<string | null>(null);

  const balance = Number(profile?.balance ?? 0);

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  };

  const fetchDeposits = async (uid: string) => {
    setLoadingRows(true);
    setRowsError(null);
    const { data, error } = await supabase
      .from('wallet_deposits')
      .select('*')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(25);

    if (error) {
      setRows([]);
      setRowsError(error.message || 'failed_to_load');
    } else {
      setRows(Array.isArray(data) ? data : []);
    }
    setLoadingRows(false);
  };

  useEffect(() => {
    if (user?.id) fetchDeposits(user.id);
  }, [user?.id]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const shouldOpen = params.get('deposit') === '1';
    const amt = params.get('amount');
    if (shouldOpen) {
      setDepositMsg(null);
      setDepositOpen(true);
      if (amt && Number.isFinite(Number(amt)) && Number(amt) > 0) setDepositAmount(String(Number(amt)));
    }
  }, [location.search]);

  const transactions = useMemo(() => {
    return rows.map((r) => ({
      id: String(r.external_id || r.id),
      type: 'DEPOSIT',
      amount: `+${Number(r.amount || 0).toFixed(2)}`,
      status: String(r.status || 'PENDING'),
      date: formatDate(String(r.created_at || '')),
    }));
  }, [rows]);

  const submitDeposit = async () => {
    if (!user?.id) return;

    setDepositMsg(null);
    const amt = Number(depositAmount);
    const external = depositExternalId.trim();
    if (!Number.isFinite(amt) || amt <= 0) {
      setDepositMsg('Invalid amount');
      return;
    }
    if (!external) {
      setDepositMsg('Missing Binance Pay Order ID');
      return;
    }

    setDepositLoading(true);
    const { data, error } = await supabase.functions.invoke('binance-verify-deposit', {
      body: {
        amount: amt,
        external_id: external,
        asset: 'USDT',
      },
    });
    setDepositLoading(false);

    if (error) {
      setDepositMsg(error.message || 'Verify failed');
      return;
    }

    const status = String((data as any)?.status || '');
    const errCode = String((data as any)?.error || '');

    if (status === 'CONFIRMED') {
      setDepositMsg('Deposit confirmed and credited');
      setDepositAmount('');
      setDepositExternalId('');
      setDepositOpen(false);
      await refreshProfile();
      await fetchDeposits(user.id);
      return;
    }

    if (errCode === 'binance_not_configured') {
      setDepositMsg('Verification not configured on server yet (BINANCE_API_KEY/SECRET missing). Deposit saved as PENDING.');
      await fetchDeposits(user.id);
      return;
    }

    if (errCode === 'not_received') {
      setDepositMsg('Order/tx not found in Binance deposits yet. Try again later.');
      await fetchDeposits(user.id);
      return;
    }

    if (errCode === 'amount_mismatch') {
      setDepositMsg(`Amount mismatch. Expected ${amt.toFixed(2)} USDT.`);
      await fetchDeposits(user.id);
      return;
    }

    if (errCode === 'external_id_already_claimed') {
      setDepositMsg('This order id / txid was already claimed.');
      await fetchDeposits(user.id);
      return;
    }

    setDepositMsg('Deposit saved as PENDING. Try again later.');
    await fetchDeposits(user.id);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div className="flex flex-col md:flex-row gap-6">
        {/* Main Balance Card */}
        <div className="flex-1 card-hacking bg-gradient-to-br from-hacking-green/10 via-dark-lighter to-dark-card border-hacking-green/30 relative overflow-hidden group">
          <div className="absolute -right-10 -top-10 opacity-5 group-hover:opacity-10 transition-opacity">
            <Wallet size={200} className="text-hacking-green" />
          </div>
          
          <div className="relative z-10 space-y-6">
            <div className="flex justify-between items-center">
              <span className="text-xs font-mono text-hacking-green uppercase tracking-widest">Available_Balance</span>
              <div className="px-2 py-1 bg-hacking-green/20 rounded border border-hacking-green/30 text-[10px] text-hacking-green font-bold">TRC-20 NETWORK</div>
            </div>
            
            <div className="space-y-1">
              <h2 className="text-5xl font-black flex items-center gap-3">
                <span className="text-hacking-green">$</span> {balance.toFixed(2)}
                <span className="text-lg text-gray-500 font-mono">USDT</span>
              </h2>
              <p className="text-[10px] text-gray-500 font-mono uppercase tracking-tighter">Synced_From_DB</p>
            </div>

            <div className="grid grid-cols-1 gap-3 pt-4">
              <button
                type="button"
                className="btn-primary py-3 flex items-center justify-center gap-2 text-xs"
                onClick={() => {
                  setDepositMsg(null);
                  setDepositOpen(true);
                }}
              >
                <ArrowDownLeft size={16} /> DEPOSIT_FUNDS (BINANCE PAY)
              </button>
            </div>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="w-full md:w-72 space-y-4">
          <div className="card-hacking p-4 flex items-center gap-4">
            <div className="p-2 bg-blue-500/10 text-blue-500 rounded-lg"><Zap size={20} /></div>
            <div>
              <p className="text-[10px] text-gray-500 font-mono uppercase">Avg_Monthly_Spend</p>
              <p className="text-lg font-bold">$124.50</p>
            </div>
          </div>
          <div className="card-hacking p-4 flex items-center gap-4">
            <div className="p-2 bg-purple-500/10 text-purple-500 rounded-lg"><ShieldCheck size={20} /></div>
            <div>
              <p className="text-[10px] text-gray-500 font-mono uppercase">Security_Level</p>
              <p className="text-lg font-bold text-hacking-green tracking-widest">MAXIMUM</p>
            </div>
          </div>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="card-hacking border-hacking-green/5">
        <div className="flex items-center justify-between mb-6">
          <h3 className="font-bold flex items-center gap-2 text-sm">
            <History size={16} className="text-hacking-green" />
            TRANSACTION_LOGS
          </h3>
          <button
            type="button"
            className="text-[10px] text-gray-500 hover:text-white uppercase font-mono transition-colors"
            onClick={() => {
              if (user?.id) fetchDeposits(user.id);
            }}
          >
            Refresh
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-dark-border text-gray-500 uppercase">
                <th className="pb-4 font-medium">TX_ID</th>
                <th className="pb-4 font-medium">Type</th>
                <th className="pb-4 font-medium">Amount</th>
                <th className="pb-4 font-medium">Date</th>
                <th className="pb-4 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border">
              {loadingRows ? (
                <tr>
                  <td className="py-6 text-gray-500" colSpan={5}>Loading...</td>
                </tr>
              ) : rowsError ? (
                <tr>
                  <td className="py-6 text-red-400" colSpan={5}>{rowsError}</td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td className="py-6 text-gray-500" colSpan={5}>No transactions yet</td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={tx.id} className="group hover:bg-white/[0.02] transition-colors">
                    <td className="py-4 text-gray-400 group-hover:text-white">{tx.id}</td>
                    <td className="py-4">
                      <span className={tx.type === 'DEPOSIT' ? 'text-hacking-green' : 'text-red-500'}>
                        {tx.type}
                      </span>
                    </td>
                    <td className="py-4 font-bold">{tx.amount} USDT</td>
                    <td className="py-4 text-gray-500">{tx.date}</td>
                    <td className="py-4 text-right">
                      <span
                        className={
                          tx.status === 'CONFIRMED'
                            ? 'px-2 py-0.5 bg-hacking-green/10 text-hacking-green rounded-full text-[10px] border border-hacking-green/20'
                            : 'px-2 py-0.5 bg-white/5 text-gray-300 rounded-full text-[10px] border border-dark-border'
                        }
                      >
                        {tx.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {depositOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg card-hacking border-hacking-green/20">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-bold text-sm uppercase tracking-widest">Deposit_Claim</h3>
              <button
                type="button"
                className="p-2 hover:bg-white/5 rounded-lg"
                aria-label="Close"
                title="Close"
                onClick={() => {
                  setDepositOpen(false);
                }}
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-mono text-gray-500 uppercase">Amount (USDT)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  placeholder="0.00"
                  className="input-hacking w-full font-mono text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono text-gray-500 uppercase">Binance Pay Order ID</label>
                <input
                  type="text"
                  value={depositExternalId}
                  onChange={(e) => setDepositExternalId(e.target.value)}
                  placeholder="Paste Binance Pay Order ID"
                  className="input-hacking w-full font-mono text-sm"
                />
              </div>

              {depositMsg && (
                <div className="p-3 bg-white/5 border border-dark-border rounded-lg text-[10px] font-mono text-gray-300 uppercase">
                  {depositMsg}
                </div>
              )}

              <button
                type="button"
                className="btn-primary w-full py-3 flex items-center justify-center gap-2 text-xs uppercase tracking-widest"
                onClick={submitDeposit}
                disabled={depositLoading}
              >
                {depositLoading ? 'VERIFYING...' : 'VERIFY_AND_CREDIT'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WalletPage;
