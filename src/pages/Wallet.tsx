import { Wallet, ArrowUpRight, ArrowDownLeft, History, Zap, ShieldCheck } from 'lucide-react';

const WalletPage = () => {
  const transactions = [
    { id: 'tx_0x12a', type: 'DEPOSIT', amount: '+50.00', status: 'CONFIRMED', date: '11-MAY-2026' },
    { id: 'tx_0x89b', type: 'WITHDRAW', amount: '-15.40', status: 'CONFIRMED', date: '10-MAY-2026' },
    { id: 'tx_0x44c', type: 'DEPOSIT', amount: '+200.00', status: 'CONFIRMED', date: '08-MAY-2026' },
  ];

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
                <span className="text-hacking-green">$</span> 250.40
                <span className="text-lg text-gray-500 font-mono">USDT</span>
              </h2>
              <p className="text-[10px] text-gray-500 font-mono uppercase tracking-tighter">≈ 0.00394 BTC | 0.082 ETH</p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-4">
              <button className="btn-primary py-3 flex items-center justify-center gap-2 text-xs">
                <ArrowDownLeft size={16} /> DEPOSIT_FUNDS
              </button>
              <button className="bg-white/5 border border-dark-border hover:bg-white/10 py-3 rounded-lg flex items-center justify-center gap-2 text-xs transition-all">
                <ArrowUpRight size={16} /> WITHDRAW_FUNDS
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
          <button className="text-[10px] text-gray-500 hover:text-white uppercase font-mono transition-colors">View_All_History</button>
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
              {transactions.map((tx) => (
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
                    <span className="px-2 py-0.5 bg-hacking-green/10 text-hacking-green rounded-full text-[10px] border border-hacking-green/20">
                      {tx.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default WalletPage;
