// electron/ipc/channels.ts
// Centralized IPC channel definitions — prevents typo bugs

export const IPC = {
  // State sync
  STATE_GET: 'state:get',
  STATE_SET: 'state:set',
  STATE_REMOVE: 'state:remove',
  STATE_CHANGED: 'state:changed',

  // Auth
  AUTH_GET_TOKEN: 'auth:getToken',
  AUTH_SET_TOKEN: 'auth:setToken',
  AUTH_REMOVE_TOKEN: 'auth:removeToken',
  AUTH_GET_USER: 'auth:getUser',
  AUTH_SET_USER: 'auth:setUser',
  AUTH_REMOVE_USER: 'auth:removeUser',

  // Window
  WINDOW_DETACH: 'window:detach',
  WINDOW_DOCK: 'window:dock',
  WINDOW_LIST: 'window:list',
  WINDOW_CLOSE: 'window:close',
  WINDOW_MINIMIZE: 'window:minimize',
  WINDOW_MAXIMIZE: 'window:maximize',
  WINDOW_IS_MAXIMIZED: 'window:isMaximized',
  WINDOW_ALWAYS_ON_TOP: 'window:alwaysOnTop',
} as const;
