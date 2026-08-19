import React, { useState } from 'react';
import {
  Box,
  Paper,
  IconButton,
  Tooltip,
  Typography,
  Chip,
  CircularProgress,
  Badge,
} from '@mui/material';
import { 
  Stop,
  PlayArrow,
  Train,
} from '@mui/icons-material';

const SeafloorTools = ({ 
  onClassify,
  onCollect,
  onStopCollect,
  onTrain,
  isCollecting,
  currentClass,
  currentShortcut,
  result,
}) => {
  const [training, setTraining] = useState(false);

  const handleClassify = async () => {
    if (!onClassify) return;
    await onClassify();
  };

  return (
    <Paper
      elevation={3}
      sx={{
        position: 'absolute',
        right: 12,
        bottom: 80,
        p: 0.5,
        bgcolor: 'rgba(30, 30, 30, 0.85)',
        backdropFilter: 'blur(10px)',
        borderRadius: 2,
        border: '1px solid rgba(255,255,255,0.1)',
        zIndex: 10,
      }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, alignItems: 'center', p: 0.5 }}>
        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.5rem' }}>
          Fundo
        </Typography>

        <Tooltip title="S - Sedimento" placement="left" arrow>
          <Chip
            label="S"
            size="small"
            sx={{ 
              width: 32, 
              height: 24,
              bgcolor: currentClass === 'Sedimento' ? '#8B4513' : 'rgba(255,255,255,0.1)',
              color: 'white',
              fontSize: '0.7rem',
              '&:hover': { bgcolor: '#8B4513' },
            }}
            onClick={() => onCollect && onCollect('Sedimento', 'S')}
          />
        </Tooltip>

        <Tooltip title="F - Coral Fragmento" placement="left" arrow>
          <Chip
            label="F"
            size="small"
            sx={{ 
              width: 32, 
              height: 24,
              bgcolor: currentClass === 'Coral_Fragmento' ? '#FF8C00' : 'rgba(255,255,255,0.1)',
              color: 'white',
              fontSize: '0.7rem',
              '&:hover': { bgcolor: '#FF8C00' },
            }}
            onClick={() => onCollect && onCollect('Coral_Fragmento', 'F')}
          />
        </Tooltip>

        <Tooltip title="R - Recife Coral" placement="left" arrow>
          <Chip
            label="R"
            size="small"
            sx={{ 
              width: 32, 
              height: 24,
              bgcolor: currentClass === 'Recife_Coral' ? '#00CED1' : 'rgba(255,255,255,0.1)',
              color: 'white',
              fontSize: '0.7rem',
              '&:hover': { bgcolor: '#00CED1' },
            }}
            onClick={() => onCollect && onCollect('Recife_Coral', 'R')}
          />
        </Tooltip>

        <Box sx={{ display: 'flex', gap: 0.5, mt: 0.5 }}>
          <Tooltip title={isCollecting ? 'Parar coleta' : 'Coletar frame'} placement="left" arrow>
            <Badge
              color="error"
              variant="dot"
              invisible={!isCollecting}
              anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
              <IconButton
                size="small"
                onClick={isCollecting ? onStopCollect : handleClassify}
                sx={{ 
                  color: isCollecting ? '#ff4444' : 'rgba(255,255,255,0.7)',
                  '&:hover': { color: 'white' },
                  p: 0.5,
                }}
              >
                {isCollecting ? <Stop fontSize="small" /> : <PlayArrow fontSize="small" />}
              </IconButton>
            </Badge>
          </Tooltip>

          <Tooltip title="Treinar modelo" placement="left" arrow>
            <IconButton
              size="small"
              onClick={() => {
                setTraining(true);
                onTrain && onTrain().finally(() => setTraining(false));
              }}
              disabled={training}
              sx={{ 
                color: 'rgba(255,255,255,0.7)', 
                '&:hover': { color: 'white' },
                p: 0.5,
              }}
            >
              {training ? <CircularProgress size={14} /> : <Train fontSize="small" />}
            </IconButton>
          </Tooltip>
        </Box>

        {result && (
          <Box sx={{ 
            mt: 0.5, 
            px: 1, 
            py: 0.5,
            borderRadius: 1,
            bgcolor: 'rgba(0,0,0,0.5)',
            textAlign: 'center',
            width: '100%',
            border: '1px solid ' + (result.color || '#1976d2'),
          }}>
            <Typography variant="caption" sx={{ color: 'white', fontSize: '0.6rem' }}>
              🌊 {result.class_name}: {Math.round(result.confidence * 100)}%
            </Typography>
          </Box>
        )}
      </Box>
    </Paper>
  );
};

export default SeafloorTools;