import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  Chip,
  IconButton,
  Tooltip,
} from '@mui/material';
import { Keyboard, Close } from '@mui/icons-material';

const ShortcutsHelp = () => {
  const [open, setOpen] = useState(false);

  const shortcuts = [
    { key: 'S', description: 'Coletar Sedimento (Seafloor)' },
    { key: 'F', description: 'Coletar Coral Fragmento (Seafloor)' },
    { key: 'R', description: 'Coletar Recife Coral (Seafloor)' },
    { key: 'Shift + S', description: 'Parar coleta de Seafloor' },
    { key: 'Ctrl + F', description: 'Classificar frame atual (Seafloor)' },
    { key: 'D', description: 'Detectar objetos (YOLO)' },
    { key: 'T', description: 'Alternar detecção contínua' },
    { key: 'M', description: 'Alternar anotação manual' },
    { key: 'A', description: 'Alternar SAM 2' },
    { key: 'Espaço', description: 'Play / Pause' },
    { key: '← / →', description: 'Frame anterior / próximo' },
  ];

  return (
    <>
      <Tooltip title="Atalhos do teclado">
        <IconButton size="small" onClick={() => setOpen(true)} sx={{ color: 'rgba(0,0,0,0.5)' }}>
          <Keyboard fontSize="small" />
        </IconButton>
      </Tooltip>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6">⌨️ Atalhos do Teclado</Typography>
          <IconButton size="small" onClick={() => setOpen(false)}>
            <Close fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {shortcuts.map((item, index) => (
              <Box key={index} sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 0.5 }}>
                <Chip 
                  label={item.key} 
                  size="small" 
                  sx={{ 
                    minWidth: 80,
                    fontWeight: 'bold',
                    backgroundColor: '#1976d2',
                    color: 'white',
                  }} 
                />
                <Typography variant="body2" color="textSecondary">
                  {item.description}
                </Typography>
              </Box>
            ))}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} variant="contained" size="small">
            Fechar
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default ShortcutsHelp;