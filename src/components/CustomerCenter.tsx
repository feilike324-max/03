import React, { useState, useMemo, useRef } from 'react';
import { 
  Search, 
  Plus, 
  Download, 
  Upload, 
  X, 
  Check, 
  Award, 
  Tag, 
  Users, 
  Coins, 
  UserPlus, 
  Trash2, 
  UserCheck, 
  ShieldAlert, 
  History,
  FileSpreadsheet
} from 'lucide-react';
import { CustomerItem, IndustryType } from '../types';

interface CustomerCenterProps {
  customers: CustomerItem[];
  selectedIndustry: IndustryType;
  addLog: (agent: string, action: string, details: string, type: 'info' | 'success' | 'warning' | 'error' | 'tool') => void;
  onUpdateCustomers: (updated: CustomerItem[]) => void;
}

export default function CustomerCenter({
  customers,
  selectedIndustry,
  addLog,
  onUpdateCustomers
}: CustomerCenterProps) {
  // State variables
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerItem | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSegment, setSelectedSegment] = useState<'all' | 'vip' | 'loyal' | 'dormant' | 'new'>('all');
  const [sortField, setSortField] = useState<'createdAt' | 'points' | 'totalSpend'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Modal / Interaction states
  const [showAddModal, setShowAddModal] = useState(false);
  const [showPointsModal, setShowPointsModal] = useState<CustomerItem | null>(null);
  const [pointsAdjustVal, setPointsAdjustVal] = useState<number>(50);
  const [pointsAdjustType, setPointsAdjustType] = useState<'add' | 'subtract'>('add');

  // Input states for adding new customer
  const [newCustName, setNewCustName] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustTier, setNewCustTier] = useState<CustomerItem['tier']>('普通会员');
  const [newCustPoints, setNewCustPoints] = useState(100);
  const [newCustTags, setNewCustTags] = useState('新注册');

  // Input states for custom tags
  const [newTagInput, setNewTagInput] = useState('');

  // Hidden file input ref for CSV import
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Group Segment definitions
  const segments = [
    { id: 'all', name: '全部客户', count: customers.length },
    { id: 'vip', name: '高值会员 (Gold+)', count: customers.filter(c => c.tier === '黄金会员' || c.tier === '白金会员' || c.tier === '钻石会员').length },
    { id: 'loyal', name: '高成长会员 (≥500分)', count: customers.filter(c => c.points >= 500).length },
    { id: 'dormant', name: '沉默客户 (Inactive)', count: customers.filter(c => c.status === 'inactive').length },
    { id: 'new', name: '近期加入 (2026年)', count: customers.filter(c => c.createdAt.startsWith('2026')).length }
  ];

  // Manual points modification
  const handleModifyPoints = (e: React.FormEvent) => {
    e.preventDefault();
    if (!showPointsModal) return;

    const change = pointsAdjustType === 'add' ? pointsAdjustVal : -pointsAdjustVal;
    const nextPoints = Math.max(0, showPointsModal.points + change);

    // Apply Tier Leveling Policy based on final score
    // points: normal < 100, silver < 300, gold < 800, platinum < 2000, diamond >= 2000
    let nextTier = showPointsModal.tier;
    if (nextPoints >= 2000) nextTier = '钻石会员';
    else if (nextPoints >= 800) nextTier = '白金会员';
    else if (nextPoints >= 300) nextTier = '黄金会员';
    else if (nextPoints >= 100) nextTier = '白银会员';
    else nextTier = '普通会员';

    const updated = customers.map(c => {
      if (c.id === showPointsModal.id) {
        return {
          ...c,
          points: nextPoints,
          tier: nextTier
        };
      }
      return c;
    });

    onUpdateCustomers(updated);
    addLog(
      'Customer Center', 
      '积分调整', 
      `手动对买家 [${showPointsModal.name}] 调整了积分 ${change >= 0 ? '+' : ''}${change} 分。当前积分为 ${nextPoints} (${nextTier})。`, 
      'success'
    );

    // If selected customer is currently viewed drawer, update it
    if (selectedCustomer?.id === showPointsModal.id) {
      setSelectedCustomer({
        ...selectedCustomer,
        points: nextPoints,
        tier: nextTier
      });
    }

    setShowPointsModal(null);
  };

  // Human Tag Injection action
  const handleAddTag = (customerId: string, tag: string) => {
    const cleanTag = tag.trim();
    if (!cleanTag) return;

    const target = customers.find(c => c.id === customerId);
    if (!target) return;

    if (target.tags.includes(cleanTag)) return;

    const updated = customers.map(c => {
      if (c.id === customerId) {
        return {
          ...c,
          tags: [...c.tags, cleanTag]
        };
      }
      return c;
    });

    onUpdateCustomers(updated);
    addLog(
      'Customer Center', 
      '添加客户标签', 
      `为客户 [${target.name}] 新增了标签 [${cleanTag}]。`, 
      'info'
    );

    if (selectedCustomer?.id === customerId) {
      setSelectedCustomer({
        ...selectedCustomer,
        tags: [...selectedCustomer.tags, cleanTag]
      });
    }
    setNewTagInput('');
  };

  // Tag Eviction action
  const handleRemoveTag = (customerId: string, tagToRemove: string) => {
    const target = customers.find(c => c.id === customerId);
    if (!target) return;

    const updated = customers.map(c => {
      if (c.id === customerId) {
        return {
          ...c,
          tags: c.tags.filter(t => t !== tagToRemove)
        };
      }
      return c;
    });

    onUpdateCustomers(updated);
    addLog(
      'Customer Center', 
      '移出客户标签', 
      `为客户 [${target.name}] 移除了标签 [${tagToRemove}]。`, 
      'warning'
    );

    if (selectedCustomer?.id === customerId) {
      setSelectedCustomer({
        ...selectedCustomer,
        tags: selectedCustomer.tags.filter(t => t !== tagToRemove)
      });
    }
  };

  // Account toggle activation state
  const handleToggleStatus = (targetId: string) => {
    const target = customers.find(c => c.id === targetId);
    if (!target) return;

    const nextStatus = target.status === 'active' ? 'inactive' : 'active';
    const updated = customers.map(c => {
      if (c.id === targetId) {
        return {
          ...c,
          status: nextStatus
        };
      }
      return c;
    });

    onUpdateCustomers(updated);
    addLog(
      'Customer Center',
      '状态翻转',
      `将买家 [${target.name}] 状态设置为 [${nextStatus === 'active' ? '启用/合规' : '停用/静默'}]。`,
      nextStatus === 'active' ? 'success' : 'warning'
    );

    if (selectedCustomer?.id === targetId) {
      setSelectedCustomer({
        ...selectedCustomer,
        status: nextStatus
      });
    }
  };

  // Add single new customer manual submit
  const handleAddNewCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName || !newCustEmail) return;

    const nextId = `CUST-${selectedIndustry.slice(0, 1).toUpperCase()}${100 + customers.length + 1}`;
    const parsedTags = newCustTags
      .split(/[,,，]/)
      .map(t => t.trim())
      .filter(Boolean);

    const newCust: CustomerItem = {
      id: nextId,
      name: newCustName,
      email: newCustEmail,
      phone: newCustPhone || '+1 (555) 000-0000',
      tier: newCustTier,
      points: Number(newCustPoints) || 0,
      tags: parsedTags,
      totalSpend: 0,
      orderCount: 0,
      status: 'active',
      createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16)
    };

    onUpdateCustomers([newCust, ...customers]);
    addLog(
      'Customer Center',
      '新增客户',
      `成功手动创建新账单客户: [${newCustName}] (${newCustEmail})，预存积分为 ${newCustPoints}，等级：${newCustTier}。`,
      'success'
    );

    // Reset fields
    setNewCustName('');
    setNewCustEmail('');
    setNewCustPhone('');
    setNewCustTier('普通会员');
    setNewCustPoints(100);
    setNewCustTags('新注册');
    setShowAddModal(false);
  };

  // File CSV Export action
  const handleExportCSV = () => {
    const headers = ['客户ID', '姓名', '联系邮箱', '电话号码', '会员等级', '积分权益', '累计消费额', '订单笔数', '标签分类', '当前状态', '创建时间'];
    const rows = filteredCustomers.map(c => [
      c.id,
      c.name,
      c.email,
      c.phone,
      c.tier,
      c.points,
      `$${c.totalSpend.toFixed(2)}`,
      c.orderCount,
      c.tags.join(';'),
      c.status === 'active' ? '正常' : '禁用',
      c.createdAt
    ]);

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" 
      + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `customers_${selectedIndustry}_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    addLog('Customer Center', '客户归档导出', `批量导出并下载当前筛选的 ${filteredCustomers.length} 位客户数据为 CSV。`, 'success');
  };

  // File CSV Import actions
  const handleTriggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        if (!text) return;

        const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
        if (lines.length <= 1) {
          throw new Error('CSV 文件数据为空');
        }

        const newLoadedCustomers: CustomerItem[] = [];
        // Skip header index
        for (let i = 1; i < lines.length; i++) {
          const cells = lines[i].split(',').map(c => c.trim());
          if (cells.length < 3) continue;

          // Header order: ['姓名', '邮箱', '电话', '会员积分', '标签(英文分号隔开)']
          const name = cells[0];
          const email = cells[1];
          const phone = cells[2] || '+1 (555) 000-0000';
          const points = Number(cells[3]) || 50;
          const tagsStr = cells[4] || '导入用户';
          
          if (!name || !email) continue;

          // Deduct membership tier
          let tier: CustomerItem['tier'] = '普通会员';
          if (points >= 2000) tier = '钻石会员';
          else if (points >= 800) tier = '白金会员';
          else if (points >= 300) tier = '黄金会员';
          else if (points >= 100) tier = '白银会员';

          const generatedId = `CUST-IMP${Math.floor(1000 + Math.random() * 9000)}`;

          newLoadedCustomers.push({
            id: generatedId,
            name,
            email,
            phone,
            tier,
            points,
            tags: tagsStr.split(';').map(t => t.trim()).filter(Boolean),
            totalSpend: 0,
            orderCount: 0,
            status: 'active',
            createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16)
          });
        }

        if (newLoadedCustomers.length === 0) {
          throw new Error('没有解析出合规的格式记录。字段配置参考: 姓名,邮箱,电话,积分,标签');
        }

        onUpdateCustomers([...newLoadedCustomers, ...customers]);
        addLog(
          'Customer Center', 
          '批量导入客户', 
          `通过 CSV 批量上传并解析成功，共计导入了 ${newLoadedCustomers.length} 位会员档案。`, 
          'success'
        );

      } catch (err: any) {
        addLog('Customer Center', '导入失败', `CSV 格式验证失败: ${err.message || '未知错误'}`, 'error');
      }
    };
    reader.readAsText(file);
    // Clear input
    e.target.value = '';
  };

  // Perform filtering & searching & segment routing
  const filteredCustomers = useMemo(() => {
    let list = [...customers];

    // Query Search (matches name, email, phone, or tag values)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(item => 
        item.name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.tags.some(t => t.toLowerCase().includes(q))
      );
    }

    // Segment routing logic
    if (selectedSegment === 'vip') {
      list = list.filter(item => item.tier === '黄金会员' || item.tier === '白金会员' || item.tier === '钻石会员');
    } else if (selectedSegment === 'loyal') {
      list = list.filter(item => item.points >= 500);
    } else if (selectedSegment === 'dormant') {
      list = list.filter(item => item.status === 'inactive');
    } else if (selectedSegment === 'new') {
      list = list.filter(item => item.createdAt.startsWith('2026'));
    }

    // Multi-dimensional sort
    list.sort((a, b) => {
      let valA: any = a[sortField];
      let valB: any = b[sortField];

      if (typeof valA === 'string') {
        return sortOrder === 'asc' 
          ? valA.localeCompare(valB) 
          : valB.localeCompare(valA);
      } else {
        return sortOrder === 'asc' 
          ? (valA - valB) 
          : (valB - valA);
      }
    });

    return list;
  }, [customers, searchQuery, selectedSegment, sortField, sortOrder]);

  return (
    <div className="flex flex-col gap-4 text-slate-800">
      
      {/* Dynamic Segment Cards Selection bar */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {segments.map(seg => (
          <button
            key={seg.id}
            id={`segment-btn-${seg.id}`}
            onClick={() => setSelectedSegment(seg.id as any)}
            className={`border rounded-xl p-3 text-left transition-all cursor-pointer flex flex-col justify-between h-[72px] shadow-xs ${
              selectedSegment === seg.id 
                ? 'border-[#07C2E3] bg-[#e6fafc]/40 font-bold' 
                : 'border-slate-150 bg-white hover:border-slate-300'
            }`}
          >
            <span className="text-[10px] text-slate-400 font-bold uppercase select-none">{seg.name}</span>
            <div className="flex items-baseline justify-between w-full mt-2">
              <span className="font-mono text-xl font-extrabold text-slate-900">{seg.count}</span>
              <span className="text-[9px] text-[#07C2E3] font-sans font-bold">人</span>
            </div>
          </button>
        ))}
      </div>

      {/* Main operational table block */}
      <div className="bg-white border border-slate-150 rounded-xl overflow-hidden shadow-sm flex flex-col">
        
        {/* Header toolbar */}
        <div className="p-3 border-b border-slate-150 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-50/20">
          
          {/* Quick search input */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              id="cust-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索客户姓名、ID、通信邮箱或标签..."
              className="w-full bg-white border border-slate-200 pl-8 pr-3 h-7 rounded-lg text-xs font-medium placeholder-slate-400 focus:outline-hidden focus:border-[#07C2E3] text-slate-800 transition-all font-mono"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 h-4 w-4 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Action trigger group */}
          <div className="flex items-center gap-1.5 shrink-0 select-none">
            
            {/* Sort selectors */}
            <select
              value={sortField}
              onChange={(e) => setSortField(e.target.value as any)}
              className="bg-white border border-slate-200 hover:border-slate-300 text-slate-600 px-2 h-6 rounded-lg text-[10px] font-bold cursor-pointer transition-all"
            >
              <option value="createdAt">按注册时间</option>
              <option value="points">按尊领积分</option>
              <option value="totalSpend">按累计消费</option>
            </select>
            
            <button
              onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
              className="bg-white border border-slate-200 hover:border-slate-300 text-slate-600 p-1 rounded-lg text-[10px] font-bold cursor-pointer flex items-center justify-center w-6 h-6 shrink-0"
              title="切换排序方向"
            >
              {sortOrder === 'asc' ? '↑' : '↓'}
            </button>

            {/* CSV Import */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleImportCSV}
              accept=".csv"
              className="hidden"
            />
            <button
              onClick={handleTriggerFileInput}
              className="bg-white border border-slate-200 hover:border-slate-300 hover:text-slate-900 text-slate-600 px-2 py-1 h-6 rounded-lg text-[10px] font-bold cursor-pointer transition-all flex items-center gap-1"
              title="导入 CSV 数据表, 字段要求: 姓名,邮箱,电话,积分,标签"
            >
              <Upload className="w-3 h-3 text-[#07C2E3]" />
              <span>导入 CSV</span>
            </button>

            {/* CSV Export */}
            <button
              onClick={handleExportCSV}
              className="bg-white border border-slate-200 hover:border-slate-300 hover:text-slate-900 text-slate-600 px-2 py-1 h-6 rounded-lg text-[10px] font-bold cursor-pointer transition-all flex items-center gap-1"
              title="导出当前筛选出的客户档案"
            >
              <Download className="w-3 h-3 text-[#07C2E3]" />
              <span>导出 CSV</span>
            </button>

            {/* Manual Insert Client */}
            <button
              onClick={() => setShowAddModal(true)}
              className="bg-[#07C2E3] hover:bg-[#06B2D0] active:scale-95 text-white px-2.5 py-1 h-6 rounded-lg text-[10px] font-extrabold cursor-pointer transition-all flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新建客户档案</span>
            </button>
          </div>

        </div>

        {/* Dense Grid layout for table & details drawer block */}
        <div className="flex flex-col lg:flex-row divide-y lg:divide-y-0 lg:divide-x divide-slate-150 min-h-[420px]">
          
          {/* Left Table Panel */}
          <div className="flex-1 overflow-x-auto min-h-[300px]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/20 border-b border-slate-150 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="p-3 w-20 text-center">客户 ID</th>
                  <th className="p-3">姓名</th>
                  <th className="p-3">邮箱与电话</th>
                  <th className="p-3 text-center">会员等级</th>
                  <th className="p-3 text-center">尊享积分</th>
                  <th className="p-3 text-right">历史总销</th>
                  <th className="p-3">标签</th>
                  <th className="p-3 text-center">状态</th>
                  <th className="p-3 text-right pr-4">快捷操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filteredCustomers.length > 0 ? (
                  filteredCustomers.map((cust) => {
                    // Style badges
                    let tierColor = 'bg-slate-50 text-slate-500 border-slate-200';
                    if (cust.tier === '钻石会员') tierColor = 'bg-indigo-50 text-indigo-700 border-indigo-150 font-bold';
                    else if (cust.tier === '白金会员') tierColor = 'bg-cyan-50 text-cyan-700 border-cyan-150 font-bold';
                    else if (cust.tier === '黄金会员') tierColor = 'bg-amber-50 text-amber-700 border-amber-150';
                    else if (cust.tier === '白银会员') tierColor = 'bg-slate-100 text-slate-650 border-slate-200';

                    return (
                      <tr
                        key={cust.id}
                        onClick={() => setSelectedCustomer(cust)}
                        className={`hover:bg-slate-50/50 cursor-pointer transition-colors border-b border-slate-100 ${
                          selectedCustomer?.id === cust.id ? 'bg-[#e6fafc]/20' : ''
                        }`}
                      >
                        <td className="p-2.5 text-center font-bold font-mono text-slate-900 text-xs">{cust.id}</td>
                        <td className="p-2.5 font-bold text-slate-900">{cust.name}</td>
                        <td className="p-2.5">
                          <div className="text-slate-800 text-xs font-mono">{cust.email}</div>
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5">{cust.phone}</div>
                        </td>
                        <td className="p-2.5 text-center">
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${tierColor}`}>
                            {cust.tier}
                          </span>
                        </td>
                        <td className="p-2.5 text-center font-mono font-bold text-slate-800 text-xs">
                          {cust.points}
                        </td>
                        <td className="p-2.5 text-right font-mono font-bold text-slate-950 text-xs">
                          ${cust.totalSpend.toFixed(2)}
                        </td>
                        <td className="p-2.5 max-w-[120px] truncate">
                          <div className="flex flex-wrap gap-1">
                            {cust.tags.slice(0, 2).map((t, i) => (
                              <span key={i} className="text-[9px] bg-slate-50 border border-slate-200 text-slate-650 px-1 py-0.2 rounded-sm whitespace-nowrap">
                                {t}
                              </span>
                            ))}
                            {cust.tags.length > 2 && (
                              <span className="text-[9px] bg-slate-100/80 border border-slate-200/50 text-slate-400 px-1 py-0.2 rounded-sm">
                                +{cust.tags.length - 2}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-2.5 text-center">
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                            cust.status === 'active' 
                              ? 'bg-emerald-50 text-emerald-600 border-emerald-100' 
                              : 'bg-rose-50 text-rose-500 border-rose-100'
                          }`}>
                            {cust.status === 'active' ? '正常' : '封禁'}
                          </span>
                        </td>
                        <td className="p-2.5 text-right pr-3 font-medium space-x-1" onClick={(e) => e.stopPropagation()}>
                          
                          {/* Points Adjustment shortcut */}
                          <button
                            onClick={() => {
                              setSelectedCustomer(cust);
                              setShowPointsModal(cust);
                            }}
                            className="bg-white hover:bg-[#e6fafc] hover:text-[#07C2E3] border border-slate-200 hover:border-[#07C2E3]/40 text-slate-700 py-0.5 px-1.5 rounded text-[10px] font-bold cursor-pointer transition-all inline-block"
                            title="快速调整会员尊赏积分"
                          >
                            调分
                          </button>

                          {/* Status flip shortcut */}
                          <button
                            onClick={() => handleToggleStatus(cust.id)}
                            className={`py-0.5 px-1.5 rounded text-[10px] font-bold cursor-pointer transition-all inline-block border ${
                              cust.status === 'active' 
                                ? 'bg-rose-50 hover:bg-rose-100 border-rose-100 text-rose-650' 
                                : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-100 text-emerald-650'
                            }`}
                          >
                            {cust.status === 'active' ? '禁用' : '激活'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={9} className="p-10 text-center text-slate-400 font-bold">
                      未查询到匹配当前筛选条件的客户。
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Right Details Drawer Side Panel */}
          <div className="w-full lg:w-[320px] bg-slate-50/50 p-4 flex flex-col gap-4 select-none shrink-0 min-h-[350px]">
            {selectedCustomer ? (
              <div className="flex flex-col gap-3.5 h-full relative text-left">
                
                {/* Drawer close button */}
                <button
                  onClick={() => setSelectedCustomer(null)}
                  className="absolute right-0 top-0 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>

                {/* Profile short view */}
                <div className="border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-[#07C2E3]/15 flex items-center justify-center font-bold text-slate-800 text-sm">
                      {selectedCustomer.name.charAt(0)}
                    </div>
                    <div>
                      <h4 className="font-extrabold text-[#07C2E3] text-sm leading-tight font-mono">{selectedCustomer.name}</h4>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">ID: {selectedCustomer.id}</p>
                    </div>
                  </div>
                </div>

                {/* Grid details description */}
                <div className="space-y-2 text-xs">
                  <span className="text-[9px] text-slate-400 font-bold block bg-slate-100 py-0.5 pl-1.5 uppercase border-y border-slate-200">
                    核心联系账户档案
                  </span>
                  
                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                    <div className="bg-white border border-slate-150 p-2 rounded-lg flex flex-col justify-between">
                      <span className="text-slate-400 uppercase text-[8px] font-bold">通信邮箱</span>
                      <span className="font-mono text-slate-700 font-bold mt-1 break-all select-all">{selectedCustomer.email}</span>
                    </div>
                    
                    <div className="bg-white border border-slate-150 p-2 rounded-lg flex flex-col justify-between">
                      <span className="text-slate-400 uppercase text-[8px] font-bold">国际电话</span>
                      <span className="font-mono text-slate-700 font-bold mt-1 select-all">{selectedCustomer.phone}</span>
                    </div>

                    <div className="bg-white border border-slate-150 p-2 rounded-lg flex flex-col justify-between h-[54px]">
                      <span className="text-slate-400 uppercase text-[8px] font-bold">历史总额度</span>
                      <span className="font-mono font-bold text-xs text-slate-900 mt-1">${selectedCustomer.totalSpend.toFixed(2)}</span>
                    </div>

                    <div className="bg-white border border-slate-150 p-2 rounded-lg flex flex-col justify-between h-[54px]">
                      <span className="text-slate-400 uppercase text-[8px] font-bold">定序订单总数</span>
                      <span className="font-mono font-bold text-xs text-slate-900 mt-1">{selectedCustomer.orderCount} 笔</span>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-150 p-2.5 rounded-lg space-y-1.5 text-[10px]">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">会员尊尚等级:</span>
                      <span className="font-bold text-[#07C2E3] flex items-center gap-0.5">
                        <Award className="w-3.5 h-3.5 text-[#07C2E3]" />
                        {selectedCustomer.tier}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-100 pt-1.5">
                      <span className="text-slate-500">账内积分总额:</span>
                      <span className="font-mono font-bold text-slate-800 text-xs flex items-center gap-0.5">
                        <Coins className="w-3 h-3 text-amber-500" />
                        {selectedCustomer.points} 分
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-100 pt-1.5">
                      <span className="text-slate-500">注册入网时间:</span>
                      <span className="font-mono text-slate-400">{selectedCustomer.createdAt}</span>
                    </div>
                  </div>
                </div>

                {/* Tags management block */}
                <div className="space-y-2 text-xs">
                  <span className="text-[9px] text-slate-400 font-bold block bg-slate-100 py-0.5 pl-1.5 uppercase border-y border-slate-200">
                    客户标签特征配置
                  </span>
                  
                  {/* Current tags display */}
                  <div className="flex flex-wrap gap-1 items-center bg-white p-2 rounded-lg border border-slate-150 min-h-[38px]">
                    {selectedCustomer.tags.length > 0 ? (
                      selectedCustomer.tags.map((t, i) => (
                        <span 
                          key={i} 
                          className="text-[9px] bg-[#e6fafc] text-[#07C2E3] font-bold px-1.5 py-0.5 rounded border border-cyan-100 flex items-center gap-1 group transition-all"
                        >
                          <span>{t}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveTag(selectedCustomer.id, t)}
                            className="hover:text-rose-500 text-slate-400 font-normal cursor-pointer text-[8px]"
                            title="移除此标签"
                          >
                            ×
                          </button>
                        </span>
                      ))
                    ) : (
                      <span className="text-[10px] text-slate-400 italic">暂无分配的标签</span>
                    )}
                  </div>

                  {/* Add tag quick form */}
                  <div className="flex gap-1">
                    <input
                      type="text"
                      id="drawer-add-tag-input"
                      value={newTagInput}
                      onChange={(e) => setNewTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          handleAddTag(selectedCustomer.id, newTagInput);
                        }
                      }}
                      placeholder="自定义标签（回车添加）"
                      className="flex-1 bg-white border border-slate-250 p-1 rounded-md text-[10px] focus:outline-hidden focus:border-[#07C2E3] text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddTag(selectedCustomer.id, newTagInput)}
                      className="bg-[#07C2E3] text-white hover:bg-[#06B2D0] px-2 rounded-md text-[10px] font-bold cursor-pointer transition-all flex items-center justify-center shrink-0"
                    >
                      添加
                    </button>
                  </div>
                </div>

                {/* Bottom diagnostic controls */}
                <div className="pt-2 border-t border-slate-200 mt-auto text-xs space-y-1.5">
                  <div className="flex justify-between items-center bg-white border border-slate-200 p-2 rounded-lg text-[10px]">
                    <span className="text-slate-500 font-bold">合规安全状态控制:</span>
                    <button
                      onClick={() => handleToggleStatus(selectedCustomer.id)}
                      className={`font-mono text-[9px] font-extrabold px-1.5 py-0.5 rounded cursor-pointer transition-all ${
                        selectedCustomer.status === 'active'
                          ? 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                          : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                      }`}
                    >
                      {selectedCustomer.status === 'active' ? '立即封禁该用户' : '解除限制激活'}
                    </button>
                  </div>
                </div>

              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-slate-400">
                <Users className="w-10 h-10 mb-2 text-slate-300 stroke-[1.5]" />
                <p className="text-xs font-bold font-sans text-slate-400/80">点击客户行查看画像档案</p>
                <p className="text-[10px] text-slate-400 max-w-[200px] mt-1 font-sans">
                  包含累计消费、积分变动、多维自定义特征标签以及账号风信审计。
                </p>
              </div>
            )}
          </div>

        </div>

      </div>

      {/* Manual Insert Client Dialog */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn select-none">
          <form 
            onSubmit={handleAddNewCustomer}
            className="bg-white border border-slate-150 rounded-xl max-w-sm w-full shadow-22xl p-5 relative space-y-4 text-left"
          >
            <button 
              type="button"
              onClick={() => setShowAddModal(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            
            <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2 text-sm">
              <UserPlus className="w-4 h-4 text-[#07C2E3]" />
              <span>新建跨国买家核心档案</span>
            </h3>

            <div className="space-y-3 text-xs">
              
              <div className="space-y-1">
                <label className="text-[10px] text-slate-450 font-bold block uppercase">客户姓名 *</label>
                <input
                  type="text"
                  required
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                  placeholder="如: Charles Xavier"
                  className="w-full bg-white border border-slate-200 p-2 rounded-lg placeholder-slate-400 text-xs focus:outline-hidden focus:border-[#07C2E3] text-slate-800"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-slate-450 font-bold block uppercase">联系邮箱 (作为唯一账单标识) *</label>
                <input
                  type="email"
                  required
                  value={newCustEmail}
                  onChange={(e) => setNewCustEmail(e.target.value)}
                  placeholder="如: professor@xavier-school.org"
                  className="w-full bg-white border border-slate-200 p-2 rounded-lg placeholder-slate-400 text-xs focus:text-slate-900 font-mono focus:outline-hidden focus:border-[#07C2E3] text-slate-800"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-slate-450 font-bold block uppercase">电话号码 (支持国别前缀)</label>
                <input
                  type="text"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(e.target.value)}
                  placeholder="如: +1 (555) 123-4567"
                  className="w-full bg-white border border-slate-200 p-2 rounded-lg placeholder-slate-400 text-xs focus:outline-hidden focus:border-[#07C2E3] text-slate-800 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-450 font-bold block uppercase">初始尊尚等级</label>
                  <select
                    value={newCustTier}
                    onChange={(e) => setNewCustTier(e.target.value as any)}
                    className="w-full bg-white border border-slate-250 p-2 rounded-lg text-xs font-bold text-slate-700"
                  >
                    <option value="普通会员">普通会员</option>
                    <option value="白银会员">白银会员</option>
                    <option value="黄金会员">黄金会员</option>
                    <option value="白金会员">白金会员</option>
                    <option value="钻石会员">钻石会员</option>
                  </select>
                </div>
                
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-450 font-bold block uppercase">预存商铺积分</label>
                  <input
                    type="number"
                    value={newCustPoints}
                    onChange={(e) => setNewCustPoints(Math.max(0, Number(e.target.value)))}
                    className="w-full bg-white border border-slate-200 p-2 rounded-lg text-xs font-mono font-bold"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-slate-450 font-bold block uppercase">分配属性标签 (用英文分号或逗号隔开)</label>
                <input
                  type="text"
                  value={newCustTags}
                  onChange={(e) => setNewCustTags(e.target.value)}
                  placeholder="如: VIP, 游戏设备控, 集团采购"
                  className="w-full bg-white border border-slate-200 p-2 rounded-lg placeholder-slate-400 text-xs focus:outline-hidden focus:border-[#07C2E3] text-slate-800"
                />
              </div>

            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-50 pt-4 text-xs">
              <button 
                type="button"
                onClick={() => setShowAddModal(false)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-1.5 px-3 rounded-lg border border-slate-200 cursor-pointer"
              >
                取消
              </button>
              <button 
                type="submit"
                className="bg-[#07C2E3] hover:bg-[#06B2D0] active:scale-95 text-white py-1.5 px-4 rounded-lg font-bold shadow-sm transition-all cursor-pointer"
              >
                立即落库创建
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manual Point Adjustment Dialog */}
      {showPointsModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn select-none">
          <form 
            onSubmit={handleModifyPoints}
            className="bg-white border border-slate-150 rounded-xl max-w-sm w-full shadow-22xl p-5 relative space-y-4 text-left"
          >
            <button 
              type="button"
              onClick={() => setShowPointsModal(null)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            
            <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2 text-sm">
              <Coins className="w-4 h-4 text-amber-500" />
              <span>会员专属积分批量调整</span>
            </h3>

            <div className="bg-slate-50 p-3 rounded-lg border border-slate-150 text-xs space-y-1">
              <p className="font-bold text-slate-800">目标买家: {showPointsModal.name}</p>
              <p className="text-[10px] text-slate-500 font-mono">结算邮箱: {showPointsModal.email}</p>
              <div className="flex justify-between items-center text-[10px] mt-1.5 pt-1.5 border-t border-slate-200">
                <span>当前积分: <b className="font-mono text-slate-800">{showPointsModal.points}</b> 分</span>
                <span>当前等级: <b className="text-indigo-650">{showPointsModal.tier}</b></span>
              </div>
            </div>

            <div className="space-y-3.5 text-xs">
              
              <div className="space-y-1.5">
                <label className="text-[10px] text-slate-450 font-bold block uppercase">积分变更策略</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPointsAdjustType('add')}
                    className={`p-2 rounded-lg border text-center font-bold cursor-pointer transition-all ${
                      pointsAdjustType === 'add'
                        ? 'border-[#07C2E3] bg-[#e6fafc]/40 text-[#07C2E3]'
                        : 'border-slate-200 text-slate-500 bg-white hover:border-slate-350'
                    }`}
                  >
                    增加 (+)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPointsAdjustType('subtract')}
                    className={`p-2 rounded-lg border text-center font-bold cursor-pointer transition-all ${
                      pointsAdjustType === 'subtract'
                        ? 'border-[#07C2E3] bg-[#e6fafc]/40 text-[#07C2E3]'
                        : 'border-slate-200 text-slate-500 bg-white hover:border-slate-350'
                    }`}
                  >
                    扣减 (-)
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-slate-450 font-bold block uppercase">数值变更分量 (正整数)</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={pointsAdjustVal}
                  onChange={(e) => setPointsAdjustVal(Math.max(1, Number(e.target.value)))}
                  className="w-full bg-white border border-slate-200 p-2 rounded-lg font-mono font-bold text-xs"
                />
              </div>

            </div>

            <div className="bg-amber-50 p-2.5 rounded border border-amber-100/70 text-amber-800 text-[10px] leading-relaxed">
              <p className="font-bold font-sans">会员等级自动晋升说明:</p>
              <p>调高积分达到对应的阈值线将触发账号等级秒级自动跃升：普通级 (&lt;100)，白银级 (&ge;100)，黄金级 (&ge;300)，白金级 (&ge;800)，钻石级 (&ge;2000)。</p>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-50 pt-4 text-xs">
              <button 
                type="button"
                onClick={() => setShowPointsModal(null)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-1.5 px-3 rounded-lg border border-slate-200 cursor-pointer"
              >
                取消
              </button>
              <button 
                type="submit"
                className="bg-[#07C2E3] hover:bg-[#06B2D0] active:scale-95 text-white py-1.5 px-4 rounded-lg font-bold shadow-sm transition-all cursor-pointer"
              >
                允许修改并对账
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
}
