import React, { useMemo, useState } from 'react';
import { GitBranch, PlusCircle, Search, Users, ZoomIn, ZoomOut } from 'lucide-react';
import { useApp } from '../core/AppContext';
import { formatINR, t } from '../core/i18n';
import type { GenealogyNode } from '../core/types';

interface TreeBranchProps {
  node: GenealogyNode;
  nodesByParent: Map<string, GenealogyNode[]>;
  selectedUid: string;
  onSelect: (node: GenealogyNode) => void;
  depth: number;
}

const TreeBranch: React.FC<TreeBranchProps> = ({
  node,
  nodesByParent,
  selectedUid,
  onSelect,
  depth,
}) => {
  const children = nodesByParent.get(node.uid) || [];
  const isSelected = node.uid === selectedUid;
  const teamSales = node.leftSales + node.rightSales;

  const isActive = node.status === 'active';

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={() => onSelect(node)}
        className={`w-48 rounded-xl border p-3 text-left transition-colors ${
          isSelected
            ? 'border-[#14532D] bg-[#DCE7D6]'
            : 'border-[#C7D7C0] bg-[#F7FAF3] hover:border-[#84A87C]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-semibold text-[#14532D]">{node.memberCode}</span>
          <span
            className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${
              isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
            }`}
          >
            {isActive ? 'Active' : 'Non-Active'}
          </span>
        </div>
        <p className="mt-1 truncate text-sm font-semibold text-[#0F2417]">{node.displayName}</p>
        <p className="text-[10.5px] text-[#43594A]">{node.rank}</p>
        <div className="mt-2 flex items-center justify-between border-t border-[#DCE6D6] pt-2 font-mono text-[10px] text-[#375140] tabular-nums">
          <span>Directs: {children.length}</span>
          <span>Team: {formatINR(teamSales)}</span>
        </div>
      </button>

      {depth < 3 && children.length > 0 && (
        <div className="flex flex-col items-center">
          <div className="h-5 w-px bg-[#9FB896]" />
          <div className="flex items-start">
            {children.map((child, idx) => (
              <div key={child.uid} className="relative flex flex-col items-center px-2.5 pt-4">
                {children.length > 1 && (
                  <>
                    <div
                      className={`absolute top-0 left-0 right-1/2 h-px ${
                        idx === 0 ? 'bg-transparent' : 'bg-[#9FB896]'
                      }`}
                    />
                    <div
                      className={`absolute top-0 left-1/2 right-0 h-px ${
                        idx === children.length - 1 ? 'bg-transparent' : 'bg-[#9FB896]'
                      }`}
                    />
                  </>
                )}
                <div className="absolute top-0 left-1/2 h-4 w-px -translate-x-1/2 bg-[#9FB896]" />
                <TreeBranch
                  node={child}
                  nodesByParent={nodesByParent}
                  selectedUid={selectedUid}
                  onSelect={onSelect}
                  depth={depth + 1}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {depth >= 3 && children.length > 0 && (
        <div className="mt-2 text-[10px] font-medium text-[#14532D]">
          +{children.length} more direct{children.length === 1 ? '' : 's'} (click to focus)
        </div>
      )}
    </div>
  );
};

export const DesktopGenealogy: React.FC = () => {
  const { authUser, profile, genealogyNodes, language, placeDownlineMember, openAuthModal } = useApp();

  const [zoom, setZoom] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [rootUid, setRootUid] = useState<string>('');
  const [selectedNode, setSelectedNode] = useState<GenealogyNode | null>(null);
  const [newName, setNewName] = useState('');
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);

  const nodesByParent = useMemo(() => {
    const map = new Map<string, GenealogyNode[]>();
    for (const n of genealogyNodes) {
      const isRoot = n.leg === 'root' || (!n.sponsorUid && !n.parentNodeId) || n.sponsorUid === n.uid;
      const parentKey = isRoot ? '__root__' : n.sponsorUid || n.parentNodeId || '__root__';
      const arr = map.get(parentKey) || [];
      arr.push(n);
      map.set(parentKey, arr);
    }
    return map;
  }, [genealogyNodes]);

  const effectiveRoot = useMemo(() => {
    if (rootUid) {
      const found = genealogyNodes.find((n) => n.uid === rootUid);
      if (found) return found;
    }
    if (profile?.uid) {
      const mine = genealogyNodes.find((n) => n.uid === profile.uid);
      if (mine) return mine;
    }
    return (
      genealogyNodes.find((n) => n.leg === 'root' || !n.parentNodeId) ||
      genealogyNodes[0] ||
      null
    );
  }, [genealogyNodes, profile?.uid, rootUid]);

  const activeInspect = selectedNode || effectiveRoot;
  const activeDirects = useMemo(
    () => (activeInspect ? nodesByParent.get(activeInspect.uid) || [] : []),
    [activeInspect, nodesByParent],
  );

  const matchingNodes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    return genealogyNodes.filter(
      (n) => n.memberCode.toLowerCase().includes(q) || n.displayName.toLowerCase().includes(q),
    );
  }, [genealogyNodes, searchTerm]);

  const handlePlace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInspect) return;
    setPlaceError(null);
    setPlacing(true);
    try {
      await placeDownlineMember({
        displayName: newName,
        parentNodeId: activeInspect.uid,
      });
      setNewName('');
    } catch (err) {
      setPlaceError(err instanceof Error ? err.message : 'Unable to add direct member.');
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-4">
        <div className="flex items-center gap-3">
          <GitBranch className="h-5 w-5 text-[#14532D]" />
          <div>
            <h2 className="text-base font-semibold text-[#0F2417]">{t(language, 'genealogyTitle')}</h2>
            <p className="text-xs text-[#43594A]">
              Unilevel Network <span aria-hidden="true">·</span> {genealogyNodes.length} partners <span aria-hidden="true">·</span> Unlimited directs per member
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#5A7261]" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search ID or name..."
              className="w-56 rounded-lg border border-[#C7D7C0] bg-[#ECF2E8] pl-8 pr-3 py-1.5 text-xs text-[#0F2417] focus:border-[#14532D] focus:bg-[#F7FAF3] focus:outline-none"
            />
            {matchingNodes.length > 0 && (
              <div className="absolute right-0 top-9 z-20 w-64 rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-1.5 shadow-lg">
                {matchingNodes.slice(0, 6).map((m) => (
                  <button
                    key={m.uid}
                    type="button"
                    onClick={() => {
                      setRootUid(m.uid);
                      setSelectedNode(m);
                      setSearchTerm('');
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-[#E2ECE0]"
                  >
                    <span className="font-medium text-[#0F2417]">{m.displayName}</span>
                    <span className="font-mono text-[#14532D]">{m.memberCode}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {authUser && profile && rootUid !== profile.uid && (
            <button
              type="button"
              onClick={() => {
                setRootUid(profile.uid);
                const mine = genealogyNodes.find((n) => n.uid === profile.uid);
                if (mine) setSelectedNode(mine);
              }}
              className="rounded-lg border border-[#14532D]/40 bg-[#DCE7D6] px-3 py-1.5 text-xs font-semibold text-[#14532D] hover:bg-[#CFE0C8]"
            >
              My Tree ({profile.memberCode})
            </button>
          )}

          {rootUid && (
            <button
              type="button"
              onClick={() => setRootUid('')}
              className="rounded-lg border border-[#C7D7C0] bg-[#ECF2E8] px-3 py-1.5 text-xs font-medium text-[#2E4B38] hover:bg-[#DCE7D6]"
            >
              Reset Root
            </button>
          )}

          <div className="flex items-center gap-1 rounded-lg border border-[#C7D7C0] bg-[#ECF2E8] p-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.1).toFixed(2))))}
              aria-label="Zoom out"
              className="rounded p-1 text-[#375140] hover:bg-[#DCE7D6]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 font-mono text-xs tabular-nums text-[#2E4B38]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))))}
              aria-label="Zoom in"
              className="rounded p-1 text-[#375140] hover:bg-[#DCE7D6]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Interactive Unilevel Tree Canvas */}
        <div className="lg:col-span-8 overflow-x-auto rounded-2xl border border-[#C7D7C0] bg-[#F2F6EE] p-8">
          {effectiveRoot ? (
            <div
              style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
              className="flex min-w-max justify-center transition-transform duration-150"
            >
              <TreeBranch
                node={effectiveRoot}
                nodesByParent={nodesByParent}
                selectedUid={activeInspect?.uid || ''}
                onSelect={(n) => setSelectedNode(n)}
                depth={0}
              />
            </div>
          ) : (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-[#2E4B38]">
                No partners in the network yet.
              </p>
              <p className="mt-1 text-xs text-[#43594A]">
                Real registered members and their direct referrals appear here automatically.
              </p>
            </div>
          )}
        </div>

        {/* Node Inspector & Direct Member Placement Panel */}
        <div className="lg:col-span-4 space-y-4">
          {activeInspect && (
            <div className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-[#43594A]">Selected Partner</p>
                <span
                  className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                    activeInspect.status === 'active'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {activeInspect.status === 'active' ? 'Active' : 'Non-Active'}
                </span>
              </div>
              <h3 className="mt-1 text-lg font-bold text-[#0F2417]">{activeInspect.displayName}</h3>
              <p className="font-mono text-xs text-[#14532D]">
                {activeInspect.memberCode} <span aria-hidden="true">·</span> {activeInspect.rank}
              </p>
              {activeInspect.sponsorUid && activeInspect.sponsorUid !== activeInspect.uid && (
                <p className="mt-1 text-[11px] text-[#43594A]">
                  Sponsored by:{' '}
                  <span className="font-mono font-semibold text-[#0F2417]">
                    {genealogyNodes.find((n) => n.uid === activeInspect.sponsorUid)?.memberCode ||
                      activeInspect.sponsorUid}
                  </span>
                </p>
              )}

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#EDF3EA] pt-4">
                <div>
                  <p className="text-[11px] text-[#43594A]">Directs</p>
                  <p className="font-mono text-xs font-semibold text-[#0F2417] tabular-nums">
                    {activeDirects.length}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#43594A]">Self Sales</p>
                  <p className="font-mono text-xs font-semibold text-[#14532D] tabular-nums">
                    {formatINR(activeInspect.personalSales)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#43594A]">Team Sales</p>
                  <p className="font-mono text-xs font-semibold text-[#0F2417] tabular-nums">
                    {formatINR(activeInspect.leftSales + activeInspect.rightSales)}
                  </p>
                </div>
              </div>

              {activeDirects.length > 0 && (
                <div className="mt-4 border-t border-[#EDF3EA] pt-3">
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#2E4B38]">
                    <Users className="h-3.5 w-3.5 text-[#14532D]" />
                    Direct Line ({activeDirects.length})
                  </p>
                  <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                    {activeDirects.map((child) => {
                      const childActive = child.status === 'active';
                      return (
                        <button
                          key={child.uid}
                          type="button"
                          onClick={() => setSelectedNode(child)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#DCE6D6] bg-[#FCFDFA] px-2.5 py-1.5 text-left text-xs hover:border-[#14532D]"
                        >
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span className="truncate font-medium text-[#0F2417]">{child.displayName}</span>
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                childActive
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {childActive ? 'Active' : 'Non-Active'}
                            </span>
                          </div>
                          <span className="shrink-0 font-mono text-[11px] text-[#14532D]">{child.memberCode}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeInspect.uid !== effectiveRoot?.uid && (
                <button
                  type="button"
                  onClick={() => setRootUid(activeInspect.uid)}
                  className="mt-4 w-full rounded-lg border border-[#C7D7C0] bg-[#ECF2E8] py-2 text-xs font-medium text-[#2E4B38] hover:bg-[#DCE7D6]"
                >
                  Focus Tree on {activeInspect.memberCode}
                </button>
              )}
            </div>
          )}

          <div className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
            <div className="flex items-center gap-2">
              <PlusCircle className="h-4 w-4 text-[#14532D]" />
              <h3 className="text-base font-semibold text-[#0F2417]">{t(language, 'addDownline')}</h3>
            </div>
            <p className="mt-1 text-xs text-[#43594A]">
              Attach unlimited direct referrals under{' '}
              <span className="font-mono font-medium text-[#14532D]">
                {activeInspect?.memberCode || 'Root'}
              </span>{' '}
              (no Left/Right cap).
            </p>

            {authUser ? (
              <form onSubmit={handlePlace} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Partner Full Name</label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Suresh Kulkarni"
                    className="mt-1 w-full rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-3 py-2 text-sm text-[#0F2417] focus:border-[#14532D] focus:bg-[#F7FAF3] focus:outline-none"
                    required
                  />
                </div>

                {placeError && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {placeError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={placing}
                  className="w-full rounded-xl bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50 transition-colors"
                >
                  {placing ? 'Adding Direct...' : t(language, 'addDownline')}
                </button>
              </form>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => openAuthModal('signup')}
                  className="rounded-xl bg-[#14532D] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#0F3F22]"
                >
                  {t(language, 'signUp')}
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('signin')}
                  className="rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-3 py-2.5 text-xs font-semibold text-[#14532D] hover:bg-[#DCE7D6]"
                >
                  {t(language, 'signIn')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
