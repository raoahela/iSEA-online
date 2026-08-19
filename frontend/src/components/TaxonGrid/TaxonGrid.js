import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Grid,
  Paper,
  Typography,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  IconButton,
  Tooltip,
  CircularProgress,
  Chip,
} from '@mui/material';
import { Add, Delete, CloudUpload, Refresh, Close } from '@mui/icons-material';
import { modelsAPI } from '../../api/client';

const TaxonGrid = ({ currentClass, onClassSelect }) => {
  const [taxons, setTaxons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openDialog, setOpenDialog] = useState(false);
  const [newTaxon, setNewTaxon] = useState('');
  const [deleteMode, setDeleteMode] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    loadTaxons();
  }, []);

  const loadTaxons = async () => {
    try {
      setLoading(true);
      const response = await modelsAPI.getClasses();
      
      if (response.data && response.data.classes) {
        const classes = response.data.classes;
        const taxonList = classes.map((name, idx) => ({
          id: String(idx),
          name: name
        }));
        setTaxons(taxonList);
        
        if (taxonList.length > 0 && !currentClass) {
          onClassSelect(taxonList[0].name);
        }
      } else {
        setTaxons([
          { id: '1', name: 'Peixe' },
          { id: '2', name: 'Ouriço' },
          { id: '3', name: 'Estrela' },
        ]);
      }
    } catch (err) {
      console.error('Erro ao carregar taxons:', err);
      setTaxons([
        { id: '1', name: 'Peixe' },
        { id: '2', name: 'Ouriço' },
        { id: '3', name: 'Estrela' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const forceReload = async () => {
    await loadTaxons();
  };

  const handleUploadModel = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.name.endsWith('.pt') && !file.name.endsWith('.onnx')) {
      alert('Formato inválido. Use .pt ou .onnx');
      return;
    }

    setUploading(true);
    try {
      await modelsAPI.load(file);
      await loadTaxons();
      alert('Modelo carregado com sucesso!');
    } catch (err) {
      alert('Erro ao carregar modelo: ' + (err.response?.data?.detail || err.message));
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const handleAddTaxon = () => {
    if (!newTaxon.trim()) return;
    const newId = String(Date.now());
    setTaxons([...taxons, { id: newId, name: newTaxon.trim() }]);
    setNewTaxon('');
    setOpenDialog(false);
  };

  const handleDeleteTaxon = (id) => {
    setTaxons(taxons.filter(t => t.id !== id));
  };

  const handleTaxonClick = (taxon) => {
    if (deleteMode) {
      handleDeleteTaxon(taxon.id);
    } else {
      onClassSelect(taxon.name);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
        <CircularProgress size={24} />
      </Box>
    );
  }

  return (
    <Paper sx={{ p: 1, height: '100%', bgcolor: deleteMode ? '#fff5f5' : 'inherit', borderRadius: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
        <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.7rem', color: '#555' }}>
          Classes ({taxons.length})
          {deleteMode && (
            <Chip
              label="Excluir"
              size="small"
              color="error"
              sx={{ ml: 1, height: 18, fontSize: '0.55rem' }}
            />
          )}
        </Typography>
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <Tooltip title="Recarregar">
            <IconButton size="small" onClick={forceReload} sx={{ p: 0.3 }}>
              <Refresh fontSize="small" sx={{ fontSize: '0.9rem' }} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Carregar modelo">
            <IconButton size="small" component="label" disabled={uploading} sx={{ p: 0.3 }}>
              <CloudUpload fontSize="small" sx={{ fontSize: '0.9rem' }} />
              <input type="file" hidden accept=".pt,.onnx,.engine" onChange={handleUploadModel} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Excluir classes">
            <IconButton
              size="small"
              color={deleteMode ? 'error' : 'default'}
              onClick={() => setDeleteMode(!deleteMode)}
              sx={{ p: 0.3 }}
            >
              <Delete fontSize="small" sx={{ fontSize: '0.9rem' }} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Adicionar classe">
            <IconButton size="small" onClick={() => setOpenDialog(true)} sx={{ p: 0.3 }}>
              <Add fontSize="small" sx={{ fontSize: '0.9rem' }} />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      <Grid container spacing={0.3}>
        {taxons.map((taxon) => (
          <Grid item xs={4} key={taxon.id}>
            <Button
              fullWidth
              variant={currentClass === taxon.name ? 'contained' : 'outlined'}
              size="small"
              sx={{
                textTransform: 'none',
                fontSize: '0.6rem',
                padding: '1px 2px',
                minHeight: '22px',
                minWidth: 0,
                borderRadius: 1,
                ...(deleteMode && {
                  '&:hover': {
                    bgcolor: 'error.main',
                    color: 'white',
                    borderColor: 'error.main',
                  },
                }),
                ...(currentClass === taxon.name && {
                  bgcolor: '#1976d2',
                  color: 'white',
                  '&:hover': {
                    bgcolor: '#1565c0',
                  },
                }),
              }}
              onClick={() => handleTaxonClick(taxon)}
            >
              {taxon.name}
            </Button>
          </Grid>
        ))}
      </Grid>

      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontSize: '1rem', display: 'flex', justifyContent: 'space-between' }}>
          Adicionar Classe
          <IconButton size="small" onClick={() => setOpenDialog(false)}>
            <Close fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Nome da classe"
            fullWidth
            size="small"
            value={newTaxon}
            onChange={(e) => setNewTaxon(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleAddTaxon()}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)} size="small">Cancelar</Button>
          <Button onClick={handleAddTaxon} variant="contained" size="small">
            Adicionar
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
};

export default TaxonGrid;