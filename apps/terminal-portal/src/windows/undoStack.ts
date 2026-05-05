import type { UndoEntry } from './types';

const MAX_UNDO = 20;
const undoStack: UndoEntry[] = [];
const redoStack: UndoEntry[] = [];

export function pushUndo(entry: UndoEntry): void {
  undoStack.push(entry);
  if (undoStack.length > MAX_UNDO) undoStack.shift();
  redoStack.length = 0;
}

export function popUndo(): UndoEntry | undefined {
  const entry = undoStack.pop();
  if (entry) redoStack.push(entry);
  return entry;
}

export function popRedo(): UndoEntry | undefined {
  const entry = redoStack.pop();
  if (entry) undoStack.push(entry);
  return entry;
}

export function getUndoCount(): number { return undoStack.length; }
export function getRedoCount(): number { return redoStack.length; }
