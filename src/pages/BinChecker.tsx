import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Search, CreditCard, MapPin, Globe, ShieldCheck, Database, Info } from 'lucide-react';
import { supabase } from '../utils/supabase';

const BinChecker = () => {
  const [bin, setBin] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [bulkInput, setBulkInput] = useState('');
  const [bulkResults, setBulkResults] = useState<any[]>([]);
  const [bulkProgress, setBulkProgress] = useState<{ total: number; done: number }>({ total: 0, done: 0 });
  const [bulkLoading, setBulkLoading] = useState(false);

  const bulkBins = useMemo(() => {
    const raw = bulkInput
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => l.replace(/\D/g, '').slice(0, 6))
      .filter((l) => /^\d{6}$/.test(l));
    return Array.from(new Set(raw)).slice(0, 200);
  }, [bulkInput]);

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bin.length < 6) return;

    setLoading(true);
    setResult(null);
    try {
      const bin6 = bin.substring(0, 6);
      const { data, error } = await supabase.functions.invoke('tool-runner', {
        body: { action: 'bin-lookup', module: 'bin-checker', inputA: bin6 },
      });
      if (error) throw error;
      if (!(data as any)?.ok) throw new Error(String((data as any)?.error ?? 'lookup_failed'));
      setResult((data as any).result);
    } catch (error) {
      console.error(error);
      setResult({
        bin: bin.substring(0, 6),
        brand: 'NOT FOUND',
        type: '—',
        level: '—',
        bank: '—',
        country: '—',
        countryCode: '—',
        flag: '🏳️'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleBulkCheck = async () => {
    if (bulkBins.length === 0) return;
    setBulkLoading(true);
    setBulkResults([]);
    setBulkProgress({ total: bulkBins.length, done: 0 });

    const chunkSize = 8;
    for (let i = 0; i < bulkBins.length; i += chunkSize) {
      const chunk = bulkBins.slice(i, i + chunkSize);
      const settled = await Promise.allSettled(
        chunk.map(async (b) => {
          const { data, error } = await supabase.functions.invoke('tool-runner', {
            body: { action: 'bin-lookup', module: 'bin-checker', inputA: b },
          });
          if (error) throw error;
          if (!(data as any)?.ok) throw new Error(String((data as any)?.error ?? 'lookup_failed'));
          return (data as any).result;
        })
      );

      const next = settled
        .map((r, idx) => {
          if (r.status === 'fulfilled') return r.value;
          return {
            bin: chunk[idx],
            brand: 'NOT FOUND',
            type: '—',
            level: '—',
            bank: '—',
            country: '—',
            countryCode: '—',
            flag: '',
          };
        });

      setBulkResults((prev) => [...prev, ...next]);
      setBulkProgress((p) => ({ total: p.total, done: Math.min(p.total, p.done + chunk.length) }));
    }

    setBulkLoading(false);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="text-center space-y-2">
        <h2 className="text-3xl font-black tracking-tight flex items-center justify-center gap-3">
          <CreditCard className="text-hacking-green" size={32} />
          BIN_CHECKER_MODULE
        </h2>
        <p className="text-gray-500 font-mono text-sm uppercase tracking-widest">Global BIN Identification & Data Retrieval</p>
      </div>

      <div className="card-hacking backdrop-blur-md bg-dark-lighter/30 border-hacking-green/20">
        <form onSubmit={handleCheck} className="space-y-6">
          <div className="space-y-3">
            <label className="text-xs font-mono text-hacking-green flex items-center gap-2">
              <Database size={14} /> INPUT_BIN_DATA
            </label>
            <div className="flex gap-3">
              <input 
                type="text" 
                maxLength={6}
                placeholder="Enter 6-digit BIN (e.g. 411111)"
                className="input-hacking flex-1 text-lg font-mono tracking-[0.5em]"
                value={bin}
                onChange={(e) => setBin(e.target.value.replace(/\D/g, ''))}
              />
              <button 
                type="submit"
                disabled={loading || bin.length < 6}
                className="btn-primary px-8 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Search size={18} />
                    SEARCH
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>

      <div className="card-hacking backdrop-blur-md bg-dark-lighter/30 border-hacking-green/20 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-xs font-mono text-hacking-green flex items-center gap-2">
            <Database size={14} /> BULK_BIN_CHECKER
          </h3>
          <button
            type="button"
            onClick={handleBulkCheck}
            disabled={bulkLoading || bulkBins.length === 0}
            className="btn-primary px-6 py-2 text-xs uppercase tracking-widest disabled:opacity-50"
            title="Check multiple BINs"
          >
            {bulkLoading ? 'RUNNING...' : `CHECK (${bulkBins.length})`}
          </button>
        </div>

        <textarea
          value={bulkInput}
          onChange={(e) => setBulkInput(e.target.value)}
          placeholder="Paste BINs here (one per line). Example:\n486796\n411111\n552433"
          className="w-full bg-dark border border-dark-border rounded-lg px-4 py-3 text-[12px] font-mono outline-none focus:border-hacking-green min-h-32"
        />

        {bulkLoading && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-gray-500">
              <span>Progress</span>
              <span className="text-hacking-green">{bulkProgress.done}/{bulkProgress.total}</span>
            </div>
            <div className="h-2 bg-white/5 border border-dark-border rounded-full overflow-hidden">
              <div
                className="h-full bg-hacking-green"
                style={{ width: `${bulkProgress.total ? Math.round((bulkProgress.done / bulkProgress.total) * 100) : 0}%` }}
              />
            </div>
          </div>
        )}

        {bulkResults.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead className="text-gray-500 uppercase tracking-widest text-[10px]">
                <tr className="border-b border-dark-border">
                  <th className="py-3">BIN</th>
                  <th className="py-3">BRAND</th>
                  <th className="py-3">TYPE</th>
                  <th className="py-3">BANK</th>
                  <th className="py-3 text-right">COUNTRY</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-border">
                {bulkResults.map((r) => (
                  <tr key={String(r.bin)} className="hover:bg-white/[0.02]">
                    <td className="py-3 text-hacking-green">{r.bin}</td>
                    <td className="py-3 text-gray-300">{r.brand}</td>
                    <td className="py-3 text-gray-300">{r.type}</td>
                    <td className="py-3 text-gray-300">{r.bank}</td>
                    <td className="py-3 text-right text-gray-300">{`${r.country} ${r.flag || ''}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {result && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-1 md:grid-cols-2 gap-6"
        >
          <div className="card-hacking bg-gradient-to-br from-dark-lighter to-dark-card">
            <h3 className="text-xs font-mono text-hacking-green mb-4 flex items-center gap-2">
              <Info size={14} /> CARD_SPECIFICATIONS
            </h3>
            <div className="space-y-4">
              {[
                { label: 'Brand', value: result.brand, icon: CreditCard },
                { label: 'Type', value: result.type, icon: ShieldCheck },
                { label: 'Level', value: result.level, icon: Database },
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between p-3 bg-white/5 rounded-lg border border-dark-border">
                  <div className="flex items-center gap-3 text-gray-400">
                    <item.icon size={16} />
                    <span className="text-xs font-mono uppercase">{item.label}</span>
                  </div>
                  <span className="font-bold text-sm text-hacking-green">{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card-hacking bg-gradient-to-br from-dark-lighter to-dark-card">
            <h3 className="text-xs font-mono text-hacking-green mb-4 flex items-center gap-2">
              <Globe size={14} /> ISSUER_DETAILS
            </h3>
            <div className="space-y-4">
              {[
                { label: 'Bank', value: result.bank, icon: Database },
                { label: 'Country', value: `${result.country} ${result.flag}`, icon: MapPin },
                { label: 'ISO Code', value: result.countryCode, icon: Globe },
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between p-3 bg-white/5 rounded-lg border border-dark-border">
                  <div className="flex items-center gap-3 text-gray-400">
                    <item.icon size={16} />
                    <span className="text-xs font-mono uppercase">{item.label}</span>
                  </div>
                  <span className="font-bold text-sm text-white">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {/* Info Card */}
      <div className="p-4 bg-hacking-green/5 border border-hacking-green/10 rounded-xl flex gap-4 items-start">
        <div className="p-2 bg-hacking-green/10 text-hacking-green rounded-lg">
          <Info size={20} />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-bold text-hacking-green uppercase">Module Intelligence</p>
          <p className="text-[10px] text-gray-500 font-mono leading-relaxed">
            Our BIN database is updated every 24 hours. If a BIN is not found or displays incorrect information, please report it to the development team. All queries are encrypted and logged for security purposes.
          </p>
        </div>
      </div>
    </div>
  );
};

export default BinChecker;
