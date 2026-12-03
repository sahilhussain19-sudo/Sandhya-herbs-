import React, { useMemo, useState } from 'react';
import { PlusCircle, Search, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useApp } from '../core/AppContext';
import { formatINR, t } from '../core/i18n';
import type { GenealogyNode } from '../core/types';

const MobileTreeBranch: React.FC<{
  node: GenealogyNode;
  nodesByParent: Map<string, GenealogyNode[]>;
  onSelect: (n: GenealogyNode) => void;
  depth: number;
}> = ({ node, nodesByParent, onSelect, depth }) => {
  const children = nodesByParent.get(node.uid) || [];
  const leftChild = children.find((c) => c.leg === 'left');
  const rightChild = children.find((c) => c.leg === 'right');

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={() => onSelect(node)}
        className="w-36 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-2.5 text-left active:scale-[0.97]"
      >
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] font-bold text-[#14532D]">{node.memberCode}</span>
          <span className="text-[10px] text-[#43594A]">{node.rank}</span>
        </div>
        <p className="mt-0.5 truncate text-xs font-semibold text-[#0F2417]">{node.displayName}</p>
        <p className="mt-1 font-mono text-[9.5px] text-[#43594A] tabular-nums">
          L:{formatINR(node.leftSales)} · R:{formatINR(node.rightSales)}
        </p>
      </button>

      {depth < 3 && (leftChild || rightChild) && (
        <div className="flex flex-col items-center">
          <div className="h-4 w-px bg-[#9FB896]" />
          <div className="relative flex items-start gap-3">
            <div className="absolute top-0 left-1/4 right-1/4 h-px bg-[#9FB896]" />
            <div className="pt-3">
              {leftChild ? (
                <MobileTreeBranch
                  node={leftChild}
                  nodesByParent={nodesByParent}
                  onSelect={onSelect}
                  depth={depth + 1}
                />
              ) : (
                <div className="w-32 rounded-2xl border border-dashed border-[#B9CCB1] bg-[#E9F0E4] py-3 text-center text-[10px] text-[#5A7261]">
                  Left Open
                </div>
              )}
            </div>
            <div className="pt-3">
              {rightChild ? (
                <MobileTreeBranch
                  node={rightChild}
                  nodesByParent={nodesByParent}
                  onSelect={onSelect}
                  depth={depth + 1}
                />
              ) : (
                <div className="w-32 rounded-2xl border border-dashed border-[#B9CCB1] bg-[#E9F0E4] py-3 text-center text-[10px] text-[#5A7261]">
                  Right Open
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const MobileGenealogyApp: React.FC = () => {
  const { authUser, profile, genealogyNodes, language, placeDownlineMember, openAuthModal } = useApp();

  const [zoom, setZoom] = useState(0.9);
  const [searchTerm, setSearchTerm] = useState('');
  const [rootUid, setRootUid] = useState('');
  const [sheetNode, setSheetNode] = useState<GenealogyNode | null>(null);
  const [newName, setNewName] = useState('');
  const [newLeg, setNewLeg] = useState<'left' | 'right'>('left');
  const [placing, setPlacing] = useState(false);

  const nodesByParent = useMemo(() => {
    const map = new Map<string, GenealogyNode[]>();
    for (const n of genealogyNodes) {
      const k = n.parentNodeId || '__root__';
      const arr = map.get(k) || [];
      arr.push(n);
      map.set(k, arr);
    }
    return map;
  }, [genealogyNodes]);

  const effectiveRoot = useMemo(() => {
    if (rootUid) {
      const found = genealogyNodes.find((n) => n.uid === rootUid);
      if (found) return found;
    }
    return genealogyNodes.find((n) => n.leg === 'root' || !n.parentNodeId) || genealogyNodes[0] || null;
  }, [genealogyNodes, rootUid]);

  const matches = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    return genealogyNodes.filter(
      (n) => n.memberCode.toLowerCase().includes(q) || n.displayName.toLowerCase().includes(q),
    );
  }, [genealogyNodes, searchTerm]);

  const handlePlace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sheetNode) return;
    setPlacing(true);
    try {
      await placeDownlineMember({
        displayName: newName,
        parentNodeId: sheetNode.uid,
        leg: newLeg,
      });
      setNewName('');
      setSheetNode(null);
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="space-y-3 px-4 pt-3 pb-24">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#5A7261]" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Find partner ID or name..."
            className="h-11 w-full rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] pl-9 pr-3 text-sm text-[#0F2417] focus:border-[#14532D] focus:outline-none"
          />
          {matches.length > 0 && (
            <div className="absolute left-0 right-0 top-12 z-20 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-1.5 shadow-lg">
              {matches.slice(0, 5).map((m) => (
                <button
                  key={m.uid}
                  type="button"
                  onClick={() => {
                    setRootUid(m.uid);
                    setSearchTerm('');
                  }}
                  className="flex h-11 w-full items-center justify-between rounded-xl px-3 text-xs active:bg-[#E2ECE0]"
                >
                  <span className="font-semibold text-[#0F2417]">{m.displayName}</span>
                  <span className="font-mono text-[#14532D]">{m.memberCode}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.1).toFixed(2))))}
          aria-label="Zoom out"
          className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] text-[#2E4B38]"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.2, Number((z + 0.1).toFixed(2))))}
          aria-label="Zoom in"
          className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] text-[#2E4B38]"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
      </div>

      <div className="flex gap-2">
        {authUser && profile && rootUid !== profile.uid && (
          <button
            type="button"
            onClick={() => setRootUid(profile.uid)}
            className="h-10 flex-1 rounded-2xl border border-[#14532D]/40 bg-[#DCE7D6] text-xs font-bold text-[#14532D]"
          >
            My Tree ({profile.memberCode})
          </button>
        )}
        {rootUid && (
          <button
            type="button"
            onClick={() => setRootUid('')}
            className="h-10 flex-1 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] text-xs font-semibold text-[#2E4B38]"
          >
            Reset to Root Tree
          </button>
        )}
      </div>

      <div className="overflow-x-auto rounded-3xl border border-[#C7D7C0] bg-[#F2F6EE] p-5">
        {effectiveRoot ? (
          <div
            style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
            className="flex min-w-[520px] justify-center"
          >
            <MobileTreeBranch
              node={effectiveRoot}
              nodesByParent={nodesByParent}
              onSelect={(n) => setSheetNode(n)}
              depth={0}
            />
          </div>
        ) : (
          <p className="py-8 text-center text-xs text-[#43594A]">Loading genealogy tree...</p>
        )}
      </div>

      {/* Node Inspector & Placement Bottom Sheet */}
      {sheetNode && (
        <div className="fixed inset-0 z-50 flex items-end bg-[#071F10]/55 backdrop-blur-xs">
          <div className="w-full rounded-t-3xl bg-[#F7FAF3] p-5 pb-safe">
            <div className="mx-auto mb-2.5 h-1.5 w-10 rounded-full bg-[#B9CCB1]" />
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0F2417]">{sheetNode.displayName}</h3>
                <p className="font-mono text-xs text-[#14532D]">
                  {sheetNode.memberCode} · {sheetNode.rank}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSheetNode(null)}
                aria-label="Close"
                className="flex h-11 w-11 items-center justify-center rounded-full text-[#43594A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl border border-[#C7D7C0] bg-[#E9F0E4] p-3 text-center">
              <div>
                <p className="text-[10px] text-[#43594A]">Left Team</p>
                <p className="font-mono text-xs font-bold text-[#0F2417]">{formatINR(sheetNode.leftSales)}</p>
              </div>
              <div>
                <p className="text-[10px] text-[#43594A]">Self Sales</p>
                <p className="font-mono text-xs font-bold text-[#14532D]">{formatINR(sheetNode.personalSales)}</p>
              </div>
              <div>
                <p className="text-[10px] text-[#43594A]">Right Team</p>
                <p className="font-mono text-xs font-bold text-[#0F2417]">{formatINR(sheetNode.rightSales)}</p>
              </div>
            </div>

            {authUser ? (
              <form onSubmit={handlePlace} className="mt-4 space-y-3 border-t border-[#DCE6D6] pt-3">
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#0F2417]">
                  <PlusCircle className="h-4 w-4 text-[#14532D]" />
                  {t(language, 'addDownline')} under {sheetNode.memberCode}
                </p>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Partner Full Name"
                  className="h-11 w-full rounded-2xl border border-[#C7D7C0] bg-[#ECF2E8] px-3.5 text-sm text-[#0F2417] focus:border-[#14532D] focus:bg-[#F7FAF3] focus:outline-none"
                  required
                />
                <div className="grid grid-cols-2 gap-2">
                  {(['left', 'right'] as const).map((leg) => (
                    <button
                      key={leg}
                      type="button"
                      onClick={() => setNewLeg(leg)}
                      className={`h-11 rounded-2xl border text-xs font-semibold capitalize ${
                        newLeg === leg
                          ? 'border-[#14532D] bg-[#DCE7D6] text-[#14532D]'
                          : 'border-[#C7D7C0] text-[#43594A]'
                      }`}
                    >
                      {leg} Leg
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={placing}
                  className="h-12 w-full rounded-2xl bg-[#14532D] text-sm font-semibold text-white active:scale-[0.98]"
                >
                  {placing ? 'Placing...' : t(language, 'addDownline')}
                </button>
              </form>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSheetNode(null);
                    openAuthModal('signup');
                  }}
                  className="h-12 rounded-2xl bg-[#14532D] text-xs font-bold text-white"
                >
                  {t(language, 'signUp')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSheetNode(null);
                    openAuthModal('signin');
                  }}
                  className="h-12 rounded-2xl border border-[#C7D7C0] bg-[#ECF2E8] text-xs font-bold text-[#14532D]"
                >
                  {t(language, 'signIn')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
