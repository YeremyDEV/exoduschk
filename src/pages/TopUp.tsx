import { useState } from 'react';
import { motion } from 'framer-motion';
import { 
  Zap, 
  CreditCard, 
  ArrowRight, 
  CheckCircle2, 
  Wallet,
  Cpu,
  History
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useNavigate } from 'react-router-dom';

const PricingCard = ({ title, price, credits, requests, features, popular }: any) => (
  <motion.div 
    whileHover={{ y: -5 }}
    className={`card-hacking relative overflow-hidden group ${popular ? 'border-hacking-green/40 bg-hacking-green/5' : ''}`}
  >
    {popular && (
      <div className="absolute top-0 right-0 bg-hacking-green text-black text-[8px] font-black px-2 py-0.5 rounded-bl-lg uppercase tracking-tighter z-10">
        Most_Efficient
      </div>
    )}
    
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-sm font-black uppercase tracking-widest text-gray-400 group-hover:text-hacking-green transition-colors">{title}</h3>
        <div className="flex items-baseline gap-1">
          <span className="text-3xl font-black">${price}</span>
          <span className="text-[10px] text-gray-500 font-mono uppercase">/ USDT</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="p-2 bg-dark-lighter border border-dark-border rounded-lg text-center">
          <p className="text-[10px] text-gray-500 font-mono uppercase">Credits</p>
          <p className="text-sm font-bold text-hacking-green">{credits}</p>
        </div>
        <div className="p-2 bg-dark-lighter border border-dark-border rounded-lg text-center">
          <p className="text-[10px] text-gray-500 font-mono uppercase">Requests</p>
          <p className="text-sm font-bold text-white">{requests}</p>
        </div>
      </div>

      <ul className="space-y-2 py-4">
        {features.map((f: string, i: number) => (
          <li key={i} className="flex items-center gap-2 text-[10px] text-gray-400 font-mono uppercase tracking-tighter">
            <CheckCircle2 size={12} className="text-hacking-green" /> {f}
          </li>
        ))}
      </ul>

      <button className="btn-primary w-full py-2 flex items-center justify-center gap-2 text-xs uppercase tracking-widest group">
        Purchase_Plan <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
      </button>
    </div>
  </motion.div>
);

const TopUp = () => {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [customAmount, setCustomAmount] = useState('5');
  const fee = 0;
  const total = Math.max(0, Number(customAmount || 0) + fee);

  const plans = [
    {
      title: "Plan 1 - BÁSICO",
      price: "10.00",
      credits: "7 DÍAS",
      requests: "BASIC",
      features: ["Acceso inmediato", "Soporte Básico"],
    },
    {
      title: "Plan 2 - INTERMEDIO",
      price: "15.00",
      credits: "15 DÍAS",
      requests: "MID",
      features: ["Acceso inmediato", "Soporte Básico", "Gates Premium", "Extracción de pasarelas"],
      popular: true
    },
    {
      title: "Plan 3 - AVANZADO",
      price: "25.00",
      credits: "30 DÍAS",
      requests: "MAX",
      features: ["Acceso inmediato", "Soporte Básico", "Gates Premium", "Extracción de pasarelas", "Asesorías Carding", "Extras y Bins Privados"],
    }
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-10">
      <div className="flex flex-col md:flex-row justify-between items-end gap-4">
        <div className="space-y-1">
          <h2 className="text-3xl font-black tracking-tighter flex items-center gap-3 uppercase">
            <Zap className="text-hacking-green" size={32} />
            Resource_Acquisition
          </h2>
          <p className="text-gray-500 font-mono text-sm uppercase tracking-widest">Recharge credits and acquire high-level access plans</p>
        </div>
        
        <div className="card-hacking py-2 px-4 flex items-center gap-4 bg-hacking-green/5 border-hacking-green/20">
          <div className="text-right">
            <p className="text-[8px] text-gray-500 font-mono uppercase">Current_Balance</p>
            <p className="text-lg font-black text-hacking-green tracking-tighter">${profile?.balance?.toFixed(2)} USDT</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-hacking-green/10 flex items-center justify-center text-hacking-green border border-hacking-green/20">
            <Wallet size={20} />
          </div>
        </div>
      </div>

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((plan, i) => (
          <PricingCard key={i} {...plan} />
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Custom Recharge */}
        <div className="card-hacking space-y-6 bg-gradient-to-br from-dark-lighter to-dark-card">
          <h3 className="font-bold text-sm flex items-center gap-2 uppercase tracking-widest border-b border-dark-border pb-4">
            <CreditCard size={18} className="text-hacking-green" /> Custom_Credit_Injection
          </h3>
          
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-mono text-gray-500 uppercase">Input_Amount (USDT)</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-hacking-green font-bold">$</span>
                <input 
                  type="number" 
                  placeholder="Min. 5.00"
                  className="input-hacking w-full pl-10 font-mono text-sm"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                />
              </div>
            </div>
            
            <div className="p-3 bg-hacking-green/5 border border-hacking-green/10 rounded-lg space-y-1">
              <div className="flex justify-between text-[10px] font-mono uppercase">
                <span className="text-gray-500">Network_Fee</span>
                <span className="text-white">{fee.toFixed(2)} USDT</span>
              </div>
              <div className="flex justify-between text-xs font-bold uppercase">
                <span className="text-gray-500">Total_To_Pay</span>
                <span className="text-hacking-green">{total.toFixed(2)} USDT</span>
              </div>
            </div>

            <button
              type="button"
              className="btn-primary w-full py-3 flex items-center justify-center gap-2 text-xs uppercase tracking-widest"
              onClick={() => {
                const amt = Number(customAmount);
                if (!Number.isFinite(amt) || amt < 5) return;
                navigate(`/wallet?deposit=1&amount=${encodeURIComponent(String(amt))}`);
              }}
              disabled={!Number.isFinite(Number(customAmount)) || Number(customAmount) < 5}
              title="Open deposit widget"
            >
              Initialize_Transfer <History size={16} />
            </button>
          </div>
        </div>

        {/* System Intelligence */}
        <div className="card-hacking space-y-6">
          <h3 className="font-bold text-sm flex items-center gap-2 uppercase tracking-widest border-b border-dark-border pb-4">
            <Cpu size={18} className="text-hacking-green" /> Protocol_Notes
          </h3>
          
          <div className="space-y-4 font-mono text-[10px] text-gray-500 uppercase leading-relaxed">
            <div className="flex gap-3">
              <div className="w-1 h-1 bg-hacking-green rounded-full mt-1.5 shrink-0" />
              <p>All transfers must be made via <span className="text-white">TRC-20 Network</span>. Other networks may result in permanent loss of funds.</p>
            </div>
            <div className="flex gap-3">
              <div className="w-1 h-1 bg-hacking-green rounded-full mt-1.5 shrink-0" />
              <p>Credits are applied automatically after <span className="text-white">1 network confirmation</span> (approx. 2-5 minutes).</p>
            </div>
            <div className="flex gap-3">
              <div className="w-1 h-1 bg-hacking-green rounded-full mt-1.5 shrink-0" />
              <p>Lifetime plans are non-transferable and linked to your <span className="text-white">Operator_Identity</span>.</p>
            </div>
            <div className="flex gap-3">
              <div className="w-1 h-1 bg-hacking-green rounded-full mt-1.5 shrink-0" />
              <p>Purchasing requests will extend your current plan's expiration date proportionally.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TopUp;
