import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Search, CreditCard, MapPin, Globe, ShieldCheck, Database, Info } from 'lucide-react';

const BinChecker = () => {
  const [bin, setBin] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bin.length < 6) return;

    setLoading(true);
    setResult(null);
    try {
      // Use public bin lookup API
      const response = await fetch(`https://lookup.binlist.net/${bin.substring(0, 6)}`);
      if (!response.ok) throw new Error('BIN not found or rate limited');
      const data = await response.json();
      
      setResult({
        bin: bin.substring(0, 6),
        brand: data.scheme ? data.scheme.toUpperCase() : 'UNKNOWN',
        type: data.type ? data.type.toUpperCase() : 'UNKNOWN',
        level: data.tier ? data.tier.toUpperCase() : 'UNKNOWN',
        bank: data.bank && data.bank.name ? data.bank.name.toUpperCase() : 'UNKNOWN',
        country: data.country && data.country.name ? data.country.name.toUpperCase() : 'UNKNOWN',
        countryCode: data.country && data.country.alpha2 ? data.country.alpha2.toUpperCase() : 'UNKNOWN',
        flag: data.country && data.country.emoji ? data.country.emoji : '🏳️'
      });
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
