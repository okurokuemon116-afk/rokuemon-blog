import { useState } from 'react';
import type { TreeDiagram, TreeNodeItem } from '../types.ts';

interface FamilyTreeDiagramProps {
  diagram: TreeDiagram;
}

const GENERATION_LABELS: Record<number, string> = {
  1: '第1世代（始祖・調査起点）',
  2: '第2世代',
  3: '第3世代',
  4: '第4世代',
};

export function FamilyTreeDiagram({ diagram }: FamilyTreeDiagramProps) {
  const [viewMode, setViewMode] = useState<'vertical' | 'horizontal'>(diagram.style);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(diagram.nodes[0]?.id ?? '');

  const generations = ([1, 2, 3, 4] as const)
    .map((gen) => ({
      gen,
      nodes: diagram.nodes.filter((n) => n.generation === gen),
    }))
    .filter((group) => group.nodes.length > 0);

  const selectedNode: TreeNodeItem | undefined =
    diagram.nodes.find((n) => n.id === selectedNodeId) ?? diagram.nodes[0];

  const parentNode = selectedNode?.parentId
    ? diagram.nodes.find((n) => n.id === selectedNode.parentId)
    : undefined;

  return (
    <section className="my-8 bg-[#F2EFE9] border border-[#E2DDD5] rounded-lg p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E2DDD5]">
        <div>
          <p className="text-xs tracking-wider text-[#57534E]">添付系図サンプル</p>
          <h3 className="font-editorial text-lg font-semibold text-[#1C1917] mt-0.5">
            {diagram.title}
          </h3>
        </div>
        <div
          role="group"
          aria-label="系図表示形式"
          className="inline-flex items-center p-1 bg-[#FBF9F5] border border-[#E2DDD5] rounded-md self-start"
        >
          <button
            type="button"
            onClick={() => setViewMode('vertical')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'vertical'
                ? 'bg-[#14532D] text-[#FBF9F5]'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            世代帯（縦系図）
          </button>
          <button
            type="button"
            onClick={() => setViewMode('horizontal')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'horizontal'
                ? 'bg-[#14532D] text-[#FBF9F5]'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            並列カード（横展開）
          </button>
        </div>
      </div>

      {/* Diagram Canvas */}
      <div className="mt-6">
        {viewMode === 'vertical' ? (
          <div className="space-y-4">
            {generations.map((group, groupIdx) => (
              <div key={group.gen} className="relative">
                <div className="grid grid-cols-1 md:grid-cols-[150px_1fr] gap-3 items-start">
                  <div className="pt-2 text-xs font-mono text-[#78716C] tabular-nums">
                    {GENERATION_LABELS[group.gen] ?? `第${group.gen}世代`}
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {group.nodes.map((node) => {
                      const isSelected = node.id === selectedNode?.id;
                      return (
                        <button
                          key={node.id}
                          type="button"
                          onClick={() => setSelectedNodeId(node.id)}
                          className={`text-left px-4 py-3 rounded-md border transition-colors min-w-[200px] flex-1 sm:flex-initial ${
                            isSelected
                              ? 'bg-[#FBF9F5] border-[#14532D] ring-1 ring-[#14532D]'
                              : 'bg-[#FBF9F5] border-[#E2DDD5] hover:border-[#A8A29E]'
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-3">
                            <span className="font-editorial text-base font-semibold text-[#1C1917]">
                              {node.name}
                            </span>
                            {node.spouse && (
                              <span className="text-xs text-[#57534E] shrink-0">
                                ＝ {node.spouse}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex items-center gap-2 text-xs text-[#57534E]">
                            <span>{node.relation}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{node.years}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
                {groupIdx < generations.length - 1 && (
                  <div className="hidden md:flex pl-[220px] py-1">
                    <div className="w-px h-5 bg-[#A8A29E]" aria-hidden="true" />
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto pb-2">
            <div className="grid grid-flow-col auto-cols-[minmax(210px,1fr)] gap-4">
              {generations.map((group) => (
                <div
                  key={group.gen}
                  className="bg-[#FBF9F5] border border-[#E2DDD5] rounded-md p-3.5 space-y-3"
                >
                  <div className="pb-2 border-b border-[#E2DDD5] text-xs font-mono text-[#78716C] tabular-nums">
                    {GENERATION_LABELS[group.gen] ?? `第${group.gen}世代`}
                  </div>
                  <div className="space-y-2.5">
                    {group.nodes.map((node) => {
                      const isSelected = node.id === selectedNode?.id;
                      return (
                        <button
                          key={node.id}
                          type="button"
                          onClick={() => setSelectedNodeId(node.id)}
                          className={`w-full text-left p-3 rounded border transition-colors ${
                            isSelected
                              ? 'bg-[#F2EFE9] border-[#14532D]'
                              : 'bg-[#FBF9F5] border-[#E2DDD5] hover:border-[#A8A29E]'
                          }`}
                        >
                          <p className="font-editorial text-sm font-semibold text-[#1C1917]">
                            {node.name}
                          </p>
                          {node.spouse && (
                            <p className="text-xs text-[#57534E] mt-0.5">
                              配偶者：{node.spouse}
                            </p>
                          )}
                          <p className="text-xs text-[#78716C] mt-1 font-mono tabular-nums">
                            {node.relation} / {node.years}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Selected Node Inspection Panel */}
      {selectedNode && (
        <div className="mt-5 pt-4 border-t border-[#E2DDD5] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
          <div>
            <span className="text-xs text-[#78716C]">選択中の人物メモ：</span>
            <span className="font-semibold text-[#1C1917] ml-1">{selectedNode.name}</span>
            {parentNode && (
              <span className="text-xs text-[#57534E] ml-2">
                （親世代：{parentNode.name}）
              </span>
            )}
            <p className="text-sm text-[#44403C] mt-1">
              {selectedNode.note || '補足メモは登録されていません。'}
            </p>
          </div>
        </div>
      )}

      <p className="mt-3 text-xs font-editorial italic text-[#57534E]">
        {diagram.caption}
      </p>
    </section>
  );
}
