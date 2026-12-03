import React, { useMemo, useState } from 'react';
import { GitBranch, PlusCircle, Search, ZoomIn, ZoomOut } from 'lucide-react';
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
  const leftChild = children.find((c) => c.leg === 'left');
  const rightChild = children.find((c) => c.leg === 'right');
  const isSelected = node.uid === selectedUid;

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
          <span className="text-[11px] font-medium text-[#43594A]">{node.rank}</span>
        </div>
        <p className="mt-1 truncate text-sm font-semibold text-[#0F2417]">{node.displayName}</p>
        <div className="mt-2 flex items-center justify-between border-t border-[#DCE6D6] pt-2 font-mono text-[10px] text-[#375140] tabular-nums">
          <span>L: {formatINR(node.leftSales)}</span>
          <span>R: {formatINR(node.rightSales)}</span>
        </div>
      </button>

      {depth < 3 && (leftChild || rightChild) && (
        <div className="flex flex-col items-center">
          <div className="h-5 w-px bg-[#9FB896]" />
          <div className="relative flex items-start gap-6">
            <div className="absolute top-0 left-1/4 right-1/4 h-px bg-[#9FB896]" />
            <div className="flex flex-col items-center pt-4">
              {leftChild ? (
                <TreeBranch
                  node={leftChild}
                  nodesByParent={nodesByParent}
                  selectedUid={selectedUid}
                  onSelect={onSelect}
                  depth={depth + 1}
                />
              ) : (
                <div className="w-40 rounded-xl border border-dashed border-[#B9CCB1] bg-[#E9F0E4] px-3 py-4 text-center text-xs text-[#5A7261]">
                  Open Left Slot
                </div>
              )}
            </div>
            <div className="flex flex-col items-center pt-4">
              {rightChild ? (
                <TreeBranch
                  node={rightChild}
                  nodesByParent={nodesByParent}
                  selectedUid={selectedUid}
                  onSelect={onSelect}
                  depth={depth + 1}
                />
              ) : (
                <div className="w-40 rounded-xl border border-dashed border-[#B9CCB1] bg-[#E9F0E4] px-3 py-4 text-center text-xs text-[#5A7261]">
                  Open Right Slot
                </div>
              )}
            </div>
          </div>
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
  const [newLeg, setNewLeg] = useState<'left' | 'right'>('left');
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);

  const nodesByParent = useMemo(() => {
    const map = new Map<string, GenealogyNode[]>();
    for (const n of genealogyNodes) {
      const parentKey = n.parentNodeId || '__root__';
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
    return (
      genealogyNodes.find((n) => n.leg === 'root' || !n.parentNodeId) ||
      genealogyNodes[0] ||
      null
    );
  }, [genealogyNodes, rootUid]);

  const activeInspect = selectedNode || effectiveRoot;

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
        leg: newLeg,
      });
      setNewName('');
    } catch (err) {
      setPlaceError(err instanceof Error ? err.message : 'Unable to place member.');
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
              {genealogyNodes.length} network nodes synced in real time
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
              onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.1).toFixed(2))))}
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
        {/* Interactive Tree Canvas */}
        <div className="lg:col-span-8 overflow-x-auto rounded-2xl border border-[#C7D7C0] bg-[#F2F6EE] p-8">
          {effectiveRoot ? (
            <div
              style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
              className="flex min-w-[680px] justify-center transition-transform duration-150"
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
            <p className="text-center text-sm text-[#43594A]">No genealogy nodes loaded.</p>
          )}
        </div>

        {/* Node Inspector & Placement Panel */}
        <div className="lg:col-span-4 space-y-4">
          {activeInspect && (
            <div className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
              <p className="text-xs text-[#43594A]">
                Selected Partner <span aria-hidden="true">·</span> {activeInspect.status}
              </p>
              <h3 className="mt-1 text-lg font-bold text-[#0F2417]">{activeInspect.displayName}</h3>
              <p className="font-mono text-xs text-[#14532D]">
                {activeInspect.memberCode} <span aria-hidden="true">·</span> {activeInspect.rank}
              </p>
              {activeInspect.sponsorUid && (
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
                  <p className="text-[11px] text-[#43594A]">Left Team</p>
                  <p className="font-mono text-xs font-semibold text-[#0F2417] tabular-nums">
                    {formatINR(activeInspect.leftSales)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#43594A]">Self Sales</p>
                  <p className="font-mono text-xs font-semibold text-[#14532D] tabular-nums">
                    {formatINR(activeInspect.personalSales)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#43594A]">Right Team</p>
                  <p className="font-mono text-xs font-semibold text-[#0F2417] tabular-nums">
                    {formatINR(activeInspect.rightSales)}
                  </p>
                </div>
              </div>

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
              Place a referred clinic client or partner directly under{' '}
              <span className="font-mono font-medium text-[#14532D]">
                {activeInspect?.memberCode || 'Root'}
              </span>
              .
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

                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Team Position</label>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    {(['left', 'right'] as const).map((leg) => (
                      <button
                        key={leg}
                        type="button"
                        onClick={() => setNewLeg(leg)}
                        className={`rounded-lg border py-2 text-xs font-medium capitalize transition-colors ${
                          newLeg === leg
                            ? 'border-[#14532D] bg-[#DCE7D6] text-[#14532D]'
                            : 'border-[#C7D7C0] text-[#43594A] hover:bg-[#ECF2E8]'
                        }`}
                      >
                        {leg} Leg
                      </button>
                    ))}
                  </div>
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
                  {placing ? 'Placing Node...' : t(language, 'addDownline')}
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
