import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GridLayout, useContainerWidth, verticalCompactor } from 'react-grid-layout';
import { gridBounds, minMaxSize } from 'react-grid-layout/core';
import ChartCard from '../charts/ChartCard';
import {
  chartsToLayout,
  GRID_COLS,
  GRID_MARGIN,
  GRID_ROW_HEIGHT,
  hasLayoutChanged,
  MOBILE_BREAKPOINT,
} from '../../lib/dashboardLayout';

const RESIZE_HANDLES = ['se', 'sw', 'e', 'w', 's'];
const CONSTRAINTS = [gridBounds, minMaxSize];

export default function DashboardGrid({
  charts,
  editMode,
  isOwner,
  refreshingId,
  deletingId,
  onEditChart,
  onChangeType,
  onRefresh,
  onDelete,
  onCommitLayout,
}) {
  const canEdit = editMode && isOwner;
  const { width, mounted, containerRef } = useContainerWidth({ measureBeforeMount: true });
  const [ready, setReady] = useState(false);
  const [activeId, setActiveId] = useState(null);
  const [resizingSize, setResizingSize] = useState(null);
  const suppressClickUntilRef = useRef(0);

  useEffect(() => {
    if (!mounted) return undefined;
    const frame = window.requestAnimationFrame(() => setReady(true));
    return () => window.cancelAnimationFrame(frame);
  }, [mounted]);

  const layout = useMemo(() => chartsToLayout(charts), [charts]);

  const gridConfig = useMemo(
    () => ({
      cols: GRID_COLS,
      rowHeight: GRID_ROW_HEIGHT,
      margin: GRID_MARGIN,
      containerPadding: [0, 0],
    }),
    []
  );

  const dragConfig = useMemo(
    () => ({
      enabled: canEdit,
      bounded: false,
      threshold: 5,
      cancel: '.rgl-no-drag',
    }),
    [canEdit]
  );

  const resizeConfig = useMemo(
    () => ({
      enabled: canEdit,
      handles: RESIZE_HANDLES,
    }),
    [canEdit]
  );

  const handleEditClick = useCallback(
    (chart) => {
      if (Date.now() < suppressClickUntilRef.current) return;
      onEditChart?.(chart);
    },
    [onEditChart]
  );

  const handleDragStart = useCallback((_layout, _oldItem, newItem) => {
    if (newItem) {
      setActiveId(Number(newItem.i));
    }
  }, []);

  const handleDragStop = useCallback(
    (finalLayout) => {
      setActiveId(null);
      suppressClickUntilRef.current = Date.now() + 250;
      if (hasLayoutChanged(charts, finalLayout)) {
        onCommitLayout?.(finalLayout);
      }
    },
    [charts, onCommitLayout]
  );

  const handleResizeStart = useCallback((_layout, _oldItem, newItem) => {
    if (newItem) {
      const id = Number(newItem.i);
      setActiveId(id);
      setResizingSize({ id, w: Math.round(newItem.w), h: Math.round(newItem.h) });
    }
  }, []);

  const handleResize = useCallback((_layout, _oldItem, newItem) => {
    if (newItem) {
      setResizingSize({
        id: Number(newItem.i),
        w: Math.round(newItem.w),
        h: Math.round(newItem.h),
      });
    }
  }, []);

  const handleResizeStop = useCallback(
    (finalLayout) => {
      setActiveId(null);
      setResizingSize(null);
      suppressClickUntilRef.current = Date.now() + 250;
      if (hasLayoutChanged(charts, finalLayout)) {
        onCommitLayout?.(finalLayout);
      }
    },
    [charts, onCommitLayout]
  );

  const isMobile = mounted && width > 0 && width < MOBILE_BREAKPOINT;

  return (
    <div
      className={`-m-3 rounded-2xl border p-3 transition-[border-color,background-color] duration-200 ${
        canEdit && !isMobile
          ? 'border-dashed border-line-strong/80 bg-surface/25'
          : 'border-transparent bg-transparent'
      }`}
    >
      <div ref={containerRef} className="w-full min-w-0">
        {!mounted ? null : isMobile ? (
          <div className="flex flex-col gap-6">
            {charts.map((chart) => (
              <div key={chart.id} className="h-[440px] w-full">
                <ChartCard
                  chart={chart}
                  editMode={canEdit}
                  fillHeight
                  onEdit={handleEditClick}
                  refreshing={refreshingId === chart.id}
                  deleting={deletingId === chart.id}
                  onChangeType={
                    isOwner ? (nextType) => onChangeType(chart, nextType) : undefined
                  }
                  onRefresh={isOwner ? onRefresh : undefined}
                  onDelete={isOwner ? onDelete : undefined}
                />
              </div>
            ))}
          </div>
        ) : (
          <GridLayout
            className={`dashboard-grid ${ready ? 'dashboard-grid-ready' : ''} ${
              canEdit ? 'dashboard-grid-editing' : ''
            }`}
            width={width}
            layout={layout}
            gridConfig={gridConfig}
            dragConfig={dragConfig}
            resizeConfig={resizeConfig}
            compactor={verticalCompactor}
            constraints={CONSTRAINTS}
            autoSize
            onDragStart={handleDragStart}
            onDragStop={handleDragStop}
            onResizeStart={handleResizeStart}
            onResize={handleResize}
            onResizeStop={handleResizeStop}
          >
            {charts.map((chart) => (
              <div key={String(chart.id)} className="h-full w-full">
                <ChartCard
                  chart={chart}
                  editMode={canEdit}
                  fillHeight
                  isInteracting={activeId === chart.id}
                  resizeBadge={
                    resizingSize && resizingSize.id === chart.id ? resizingSize : null
                  }
                  onEdit={handleEditClick}
                  refreshing={refreshingId === chart.id}
                  deleting={deletingId === chart.id}
                  onChangeType={
                    isOwner ? (nextType) => onChangeType(chart, nextType) : undefined
                  }
                  onRefresh={isOwner ? onRefresh : undefined}
                  onDelete={isOwner ? onDelete : undefined}
                />
              </div>
            ))}
          </GridLayout>
        )}
      </div>
    </div>
  );
}
