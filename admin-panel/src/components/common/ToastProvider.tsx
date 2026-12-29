import { createContext, useContext, useState, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';

interface ToastCtx {
  notify: (message: string, severity?: 'success' | 'error' | 'warning' | 'info') => void;
}

const Context = createContext<ToastCtx>({ notify: () => undefined });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const [severity, setSeverity] = useState<'success' | 'error' | 'warning' | 'info'>('info');

  const notify = (message: string, sev: 'success' | 'error' | 'warning' | 'info' = 'success') => {
    setMsg(message);
    setSeverity(sev);
    setOpen(true);
  };

  return (
    <Context.Provider value={{ notify }}>
      {children}
      <Snackbar open={open} autoHideDuration={4000} onClose={() => setOpen(false)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <Alert onClose={() => setOpen(false)} severity={severity} variant="filled" sx={{ width: '100%' }}>
          {msg}
        </Alert>
      </Snackbar>
    </Context.Provider>
  );
}

export function useToast() {
  return useContext(Context);
}
