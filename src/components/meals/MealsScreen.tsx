import React, { useMemo, useRef, useState } from 'react';
import { Plus, UtensilsCrossed, X, Folder as FolderIcon } from 'lucide-react';
import { Meal, MealLayoutItem } from '../../types';
import { useMeals } from '../../hooks/useMeals';
import { useIngredients } from '../../hooks/useIngredients';
import { useMealLayout } from '../../hooks/useMealLayout';
import { useTileDrag, DragState, DropTarget } from '../../hooks/useTileDrag';
import { useAppStore } from '../../stores/appStore';
import { combine, moveInFolder, moveItem, removeFromFolder, renameFolder } from '../../utils/mealLayout';
import { FolderTile, MealDetailSheet, MealTile } from './MealCard';
import { mealTotal, resolveMealEntries } from '../../utils/mealEntries';
import { MealForm } from './MealForm';

type View = { type: 'list' } | { type: 'create' } | { type: 'edit'; meal: Meal };
type Folder = Extract<MealLayoutItem, { kind: 'folder' }>;

/** Ring/edge highlight for the tile under the dragged one. */
function dropClass(id: string, target: DropTarget): string {
  if (!target || !('id' in target) || target.id !== id) return '';
  if (target.type === 'combine') return 'ring-2 ring-blue-500 ring-offset-2 rounded-xl scale-[1.03]';
  return target.type === 'before'
    ? 'shadow-[-4px_0_0_0_#3b82f6] rounded-xl'
    : 'shadow-[4px_0_0_0_#3b82f6] rounded-xl';
}

/** The card that follows the finger while dragging. */
const DragGhost: React.FC<{ drag: DragState; label: string; sub: string }> = ({ drag, label, sub }) => (
  <div
    className="fixed z-[70] pointer-events-none bg-white rounded-xl border border-blue-300 shadow-2xl p-3 scale-105 opacity-95"
    style={{ left: drag.x - drag.offsetX, top: drag.y - drag.offsetY, width: drag.width, height: drag.height }}
  >
    <p className="font-semibold text-gray-900 text-sm line-clamp-2">{label}</p>
    <p className="text-xs text-gray-500 mt-1">{sub}</p>
  </div>
);

// ─── Folder overlay ────────────────────────────────────────────────────────────

interface FolderSheetProps {
  folder: Folder;
  meals: Meal[];
  calories: Map<string, number>;
  startRenaming: boolean;
  onClose: () => void;
  onRename: (name: string) => void;
  onReorder: (sourceId: string, targetId: string | null, side?: 'before' | 'after') => void;
  onRemove: (mealId: string) => void;
  onOpenMeal: (meal: Meal) => void;
  onLog: (meal: Meal) => void;
  onToggleFavorite: (meal: Meal) => void;
}

const FolderSheet: React.FC<FolderSheetProps> = ({
  folder,
  meals,
  calories,
  startRenaming,
  onClose,
  onRename,
  onReorder,
  onRemove,
  onOpenMeal,
  onLog,
  onToggleFavorite,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState(startRenaming);
  const [name, setName] = useState(folder.name);

  const { drag, target, bindTile, wasDrag } = useTileDrag({
    containerRef: panelRef,
    onDrop: (src, t) => {
      if (!t) return;
      if (t.type === 'outside') {
        onRemove(src);
        if (folder.mealIds.length <= 2) onClose(); // folder dissolves
      } else if (t.type === 'before' || t.type === 'after') onReorder(src, t.id, t.type);
      else if (t.type === 'end') onReorder(src, null);
    },
  });

  const commitName = () => {
    const trimmed = name.trim() || 'Folder';
    setName(trimmed);
    if (trimmed !== folder.name) onRename(trimmed);
    setEditing(false);
  };

  const dragged = drag ? meals.find((m) => m.id === drag.id) : undefined;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => !drag && onClose()}>
      <div
        ref={panelRef}
        className={`bg-gray-50 rounded-2xl shadow-xl w-full max-w-lg max-h-[80vh] overflow-y-auto p-4 transition ${
          target?.type === 'outside' ? 'opacity-60' : ''
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 mb-3">
          <FolderIcon className="w-5 h-5 text-gray-500 flex-shrink-0" />
          {editing ? (
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onFocus={(e) => e.target.select()}
              onBlur={commitName}
              onKeyDown={(e) => e.key === 'Enter' && commitName()}
              aria-label="Folder name"
              className="flex-1 min-w-0 px-2 py-1 text-lg font-bold border border-blue-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="flex-1 min-w-0 text-left text-lg font-bold text-gray-900 truncate hover:text-blue-700"
              title="Rename folder"
            >
              {name}
            </button>
          )}
          <button type="button" onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600" aria-label="Close folder">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {meals.map((meal) => (
            <div
              key={meal.id}
              {...bindTile(meal.id)}
              className={`h-24 transition ${drag?.id === meal.id ? 'opacity-30' : ''} ${dropClass(meal.id, target)}`}
            >
              <MealTile
                meal={meal}
                calories={calories.get(meal.id) ?? 0}
                onOpen={() => !wasDrag() && onOpenMeal(meal)}
                onLog={() => onLog(meal)}
                onToggleFavorite={() => onToggleFavorite(meal)}
              />
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-400 mt-3 text-center">
          Tap the name to rename. Long-press a card and drag it out to remove it from the folder.
        </p>
      </div>
      {drag && dragged && (
        <DragGhost drag={drag} label={dragged.name} sub={`${Math.round(calories.get(dragged.id) ?? 0)} cal`} />
      )}
    </div>
  );
};

// ─── Screen ───────────────────────────────────────────────────────────────────

export const MealsScreen: React.FC = () => {
  const { meals, variables, isLoading, createMeal, updateMeal, deleteMeal, toggleFavorite } = useMeals();
  const { ingredients } = useIngredients();
  const { items, saveLayout } = useMealLayout(meals);
  const { setActiveTab, setPendingLogMealId } = useAppStore();

  const [view, setView] = useState<View>({ type: 'list' });
  const [openMealId, setOpenMealId] = useState<string | null>(null);
  const [openFolder, setOpenFolder] = useState<{ id: string; rename: boolean } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const mealById = useMemo(() => new Map(meals.map((m) => [m.id, m])), [meals]);
  const calories = useMemo(
    () => new Map(meals.map((m) => [m.id, mealTotal(resolveMealEntries(m, variables, ingredients)).calories])),
    [meals, variables, ingredients],
  );

  const startLog = (meal: Meal) => {
    setPendingLogMealId(meal.id);
    setActiveTab('log');
  };

  const { drag, target, bindTile, wasDrag } = useTileDrag({
    containerRef: gridRef,
    canCombine: (src) => items.find((i) => i.id === src)?.kind === 'meal',
    onDrop: (src, t) => {
      if (!t || t.type === 'outside') return;
      if (t.type === 'combine') {
        const r = combine(items, src, t.id);
        if (r.folderId) {
          saveLayout(r.items);
          if (r.created) setOpenFolder({ id: r.folderId, rename: true });
        }
      } else if (t.type === 'end') {
        saveLayout(moveItem(items, src, null));
      } else {
        saveLayout(moveItem(items, src, t.id, t.type));
      }
    },
  });

  const handleDelete = (meal: Meal) => {
    if (confirm(`Delete "${meal.name}"?`)) {
      setOpenMealId(null);
      deleteMeal(meal);
    }
  };

  // ── Loading ──

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8 text-center">
        <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-2" />
        <p className="text-gray-600">Loading meals…</p>
      </div>
    );
  }

  // ── Create / edit ──

  if (view.type === 'create') {
    return (
      <MealForm
        ingredients={ingredients}
        onSave={async (name, entries) => {
          await createMeal(name, entries);
          setView({ type: 'list' });
        }}
        onCancel={() => setView({ type: 'list' })}
      />
    );
  }

  if (view.type === 'edit') {
    return (
      <MealForm
        meal={view.meal}
        variables={variables}
        ingredients={ingredients}
        onSave={async (name, entries) => {
          await updateMeal(view.meal, name, entries);
          setView({ type: 'list' });
        }}
        onCancel={() => setView({ type: 'list' })}
      />
    );
  }

  // ── List ──

  const openMeal = openMealId ? mealById.get(openMealId) : undefined;
  const folder = openFolder
    ? (items.find((i) => i.kind === 'folder' && i.id === openFolder.id) as Folder | undefined)
    : undefined;
  const draggedItem = drag ? items.find((i) => i.id === drag.id) : undefined;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between gap-4 mb-2">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Meal Templates</h1>
          {meals.length > 0 && (
            <p className="text-gray-500 mt-1">
              {meals.length} template{meals.length !== 1 ? 's' : ''}
            </p>
          )}
        </div>
        <button
          onClick={() => setView({ type: 'create' })}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition font-medium"
        >
          <Plus className="w-5 h-5" />
          <span className="hidden sm:inline">Create Meal</span>
          <span className="sm:hidden">New</span>
        </button>
      </div>

      {meals.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12 text-center mt-6">
          <UtensilsCrossed className="w-14 h-14 text-gray-200 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">No meal templates yet</h2>
          <p className="text-gray-500 max-w-sm mx-auto mb-6">
            Build reusable meal templates from your ingredients. Log a whole meal in one tap.
          </p>
          {ingredients.length === 0 ? (
            <p className="text-sm text-amber-600 bg-amber-50 rounded-lg px-4 py-3 inline-block">
              Add some in the Ingredients tab first, then come back to create a meal.
            </p>
          ) : (
            <button
              onClick={() => setView({ type: 'create' })}
              className="inline-flex items-center gap-2 bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition font-medium"
            >
              <Plus className="w-5 h-5" />
              Create First Meal
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="text-xs text-gray-400 mb-4">
            Long-press a card to move it. Drop it on another card to make a folder.
          </p>
          <div ref={gridRef} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 pb-8">
            {items.map((item) => {
              const common = `h-24 transition ${drag?.id === item.id ? 'opacity-30' : ''} ${dropClass(item.id, target)}`;
              if (item.kind === 'folder') {
                const folderMeals = item.mealIds.map((id) => mealById.get(id)).filter(Boolean) as Meal[];
                return (
                  <div key={item.id} {...bindTile(item.id)} className={common}>
                    <FolderTile
                      name={item.name}
                      meals={folderMeals}
                      highlight={target?.type === 'combine' && target.id === item.id}
                      onOpen={() => !wasDrag() && setOpenFolder({ id: item.id, rename: false })}
                    />
                  </div>
                );
              }
              const meal = mealById.get(item.id);
              if (!meal) return null;
              return (
                <div key={item.id} {...bindTile(item.id)} className={common}>
                  <MealTile
                    meal={meal}
                    calories={calories.get(meal.id) ?? 0}
                    onOpen={() => !wasDrag() && setOpenMealId(meal.id)}
                    onLog={() => startLog(meal)}
                    onToggleFavorite={() => toggleFavorite(meal)}
                  />
                </div>
              );
            })}
          </div>
        </>
      )}

      {drag && draggedItem && (
        <DragGhost
          drag={drag}
          label={draggedItem.kind === 'folder' ? draggedItem.name : mealById.get(draggedItem.id)?.name ?? ''}
          sub={
            draggedItem.kind === 'folder'
              ? `${draggedItem.mealIds.length} meals`
              : `${Math.round(calories.get(draggedItem.id) ?? 0)} cal`
          }
        />
      )}

      {folder && openFolder && (
        <FolderSheet
          key={folder.id}
          folder={folder}
          meals={folder.mealIds.map((id) => mealById.get(id)).filter(Boolean) as Meal[]}
          calories={calories}
          startRenaming={openFolder.rename}
          onClose={() => setOpenFolder(null)}
          onRename={(name) => saveLayout(renameFolder(items, folder.id, name))}
          onReorder={(src, tgt, side) => saveLayout(moveInFolder(items, folder.id, src, tgt, side))}
          onRemove={(mealId) => saveLayout(removeFromFolder(items, folder.id, mealId))}
          onOpenMeal={(m) => setOpenMealId(m.id)}
          onLog={startLog}
          onToggleFavorite={toggleFavorite}
        />
      )}

      {openMeal && (
        <MealDetailSheet
          meal={openMeal}
          entries={resolveMealEntries(openMeal, variables, ingredients)}
          onClose={() => setOpenMealId(null)}
          onLog={() => startLog(openMeal)}
          onEdit={() => {
            setOpenMealId(null);
            setOpenFolder(null);
            setView({ type: 'edit', meal: openMeal });
          }}
          onDelete={() => handleDelete(openMeal)}
          onToggleFavorite={() => toggleFavorite(openMeal)}
        />
      )}
    </div>
  );
};
