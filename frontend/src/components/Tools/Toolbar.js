import React from 'react';
import {
  Box,
  Paper,
  IconButton,
  Tooltip,
  Divider,
  Stack,
  Badge,
} from '@mui/material';
import {
  FolderOpen,
  VideoCameraFront,
  PlayArrow,
  Search,
  Draw,
  Crop,
  Save,
  CloudUpload,
  Keyboard,
} from '@mui/icons-material';
import ShortcutsHelp from '../Common/ShortcutsHelp';

const Toolbar = ({
  onLoadVideo,
  onToggleLive,
  onToggleDetection,
  onDetectFrame,
  onToggleAnnotation,
  onToggleSAM,
  onSaveAnnotations,
  onExportBIIGLE,
  detectionActive,
  drawingActive,
  samActive,
  liveActive,
  uploadingVideo,
}) => {
  return (
    <Paper
      elevation={3}
      sx={{
        position: 'absolute',
        left: 12,
        top: '50%',
        transform: 'translateY(-50%)',
        p: 0.5,
        bgcolor: 'rgba(30, 30, 30, 0.85)',
        backdropFilter: 'blur(10px)',
        borderRadius: 2,
        border: '1px solid rgba(255,255,255,0.1)',
        zIndex: 10,
      }}
    >
      <Stack spacing={0.5} alignItems="center" sx={{ py: 0.5 }}>
        {/* ===== BOTÃO DE CARREGAR VÍDEO ===== */}
        <Tooltip title={uploadingVideo ? 'Enviando...' : 'Carregar vídeo'} placement="right" arrow>
          <Badge
            color="info"
            variant="dot"
            invisible={!uploadingVideo}
            anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
          >
            <IconButton
              component="label"
              size="small"
              disabled={uploadingVideo}
              sx={{ color: 'rgba(255,255,255,0.7)', '&:hover': { color: 'white', bgcolor: 'rgba(255,255,255,0.1)' } }}
            >
              <FolderOpen fontSize="small" />
              <input type="file" hidden accept="video/*" onChange={onLoadVideo} disabled={uploadingVideo} />
            </IconButton>
          </Badge>
        </Tooltip>

        <Divider flexItem sx={{ borderColor: 'rgba(255,255,255,0.1)', my: 0.5 }} />

        {/* ===== BOTÃO MODO AO VIVO ===== */}
        <Tooltip title="Modo ao vivo" placement="right" arrow>
          <IconButton 
            onClick={onToggleLive} 
            size="small"
            sx={{ 
              color: liveActive ? '#ff4444' : 'rgba(255,255,255,0.7)',
              '&:hover': { color: liveActive ? '#ff6666' : 'white', bgcolor: 'rgba(255,255,255,0.1)' }
            }}
          >
            <VideoCameraFront fontSize="small" />
          </IconButton>
        </Tooltip>

        <Divider flexItem sx={{ borderColor: 'rgba(255,255,255,0.1)', my: 0.5 }} />

        {/* ===== BOTÃO DETECÇÃO CONTÍNUA ===== */}
        <Tooltip title={detectionActive ? 'Detecção contínua: ATIVA' : 'Detecção contínua: INATIVA'} placement="right" arrow>
          <Badge 
            color="primary" 
            variant="dot" 
            invisible={!detectionActive}
            anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
          >
            <IconButton 
              onClick={onToggleDetection} 
              size="small"
              sx={{ 
                color: detectionActive ? '#4fc3f7' : 'rgba(255,255,255,0.7)',
                '&:hover': { color: 'white', bgcolor: 'rgba(255,255,255,0.1)' }
              }}
            >
              <PlayArrow fontSize="small" />
            </IconButton>
          </Badge>
        </Tooltip>

        {/* ===== BOTÃO DETECTAR FRAME ===== */}
        <Tooltip title="Detectar frame atual (D)" placement="right" arrow>
          <IconButton 
            onClick={onDetectFrame} 
            size="small"
            sx={{ color: 'rgba(255,255,255,0.7)', '&:hover': { color: 'white', bgcolor: 'rgba(255,255,255,0.1)' } }}
          >
            <Search fontSize="small" />
          </IconButton>
        </Tooltip>

        <Divider flexItem sx={{ borderColor: 'rgba(255,255,255,0.1)', my: 0.5 }} />

        {/* ===== BOTÃO ANOTAÇÃO MANUAL ===== */}
        <Tooltip title={drawingActive ? 'Anotação manual: ATIVA (M)' : 'Anotação manual: INATIVA (M)'} placement="right" arrow>
          <Badge 
            color="success" 
            variant="dot" 
            invisible={!drawingActive}
            anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
          >
            <IconButton 
              onClick={onToggleAnnotation} 
              size="small"
              sx={{ 
                color: drawingActive ? '#66bb6a' : 'rgba(255,255,255,0.7)',
                '&:hover': { color: 'white', bgcolor: 'rgba(255,255,255,0.1)' }
              }}
            >
              <Draw fontSize="small" />
            </IconButton>
          </Badge>
        </Tooltip>

        {/* ===== BOTÃO SAM 2 ===== */}
        <Tooltip title={samActive ? 'SAM 2: ATIVO (A)' : 'SAM 2: INATIVO (A)'} placement="right" arrow>
          <Badge 
            color="secondary" 
            variant="dot" 
            invisible={!samActive}
            anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
          >
            <IconButton 
              onClick={onToggleSAM} 
              size="small"
              sx={{ 
                color: samActive ? '#ab47bc' : 'rgba(255,255,255,0.7)',
                '&:hover': { color: 'white', bgcolor: 'rgba(255,255,255,0.1)' }
              }}
            >
              <Crop fontSize="small" />
            </IconButton>
          </Badge>
        </Tooltip>

        <Divider flexItem sx={{ borderColor: 'rgba(255,255,255,0.1)', my: 0.5 }} />

        {/* ===== BOTÃO SALVAR ===== */}
        <Tooltip title="Salvar anotações" placement="right" arrow>
          <IconButton 
            onClick={onSaveAnnotations} 
            size="small"
            sx={{ color: 'rgba(255,255,255,0.7)', '&:hover': { color: 'white', bgcolor: 'rgba(255,255,255,0.1)' } }}
          >
            <Save fontSize="small" />
          </IconButton>
        </Tooltip>

        {/* ===== BOTÃO EXPORTAR BIIGLE ===== */}
        <Tooltip title="Exportar para BIIGLE" placement="right" arrow>
          <IconButton 
            onClick={onExportBIIGLE} 
            size="small"
            sx={{ color: 'rgba(255,255,255,0.7)', '&:hover': { color: 'white', bgcolor: 'rgba(255,255,255,0.1)' } }}
          >
            <CloudUpload fontSize="small" />
          </IconButton>
        </Tooltip>

        <Divider flexItem sx={{ borderColor: 'rgba(255,255,255,0.1)', my: 0.5 }} />

        {/* ===== BOTÃO ATALHOS ===== */}
        <ShortcutsHelp />
      </Stack>
    </Paper>
  );
};

export default Toolbar;