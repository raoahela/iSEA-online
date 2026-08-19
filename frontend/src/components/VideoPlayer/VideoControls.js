import React from 'react';
import {
  Box,
  IconButton,
  Slider,
  Typography,
  Tooltip,
  Paper,
  Chip,
} from '@mui/material';
import {
  PlayArrow,
  Pause,
  SkipNext,
  SkipPrevious,
} from '@mui/icons-material';

const VideoControls = ({
  playing,
  currentTime,
  duration,
  currentFrame,
  totalFrames,
  onPlayToggle,
  onSeek,
  onNextFrame,
  onPreviousFrame,
}) => {
  const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return '00:00:00';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleSliderChange = (_, value) => {
    onSeek(value);
  };

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <Paper
      elevation={2}
      sx={{
        width: '100%',
        p: 1,
        bgcolor: 'white',
        borderRadius: 2,
        mt: 1,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Tooltip title="Frame anterior (←)" arrow>
          <IconButton onClick={onPreviousFrame} size="small" sx={{ color: '#555' }}>
            <SkipPrevious />
          </IconButton>
        </Tooltip>

        <Tooltip title={playing ? 'Pausar (Espaço)' : 'Reproduzir (Espaço)'} arrow>
          <IconButton
            onClick={onPlayToggle}
            size="medium"
            sx={{
              bgcolor: playing ? '#e3f2fd' : '#1976d2',
              color: playing ? '#1976d2' : 'white',
              '&:hover': {
                bgcolor: playing ? '#bbdefb' : '#1565c0',
              },
            }}
          >
            {playing ? <Pause /> : <PlayArrow />}
          </IconButton>
        </Tooltip>

        <Tooltip title="Próximo frame (→)" arrow>
          <IconButton onClick={onNextFrame} size="small" sx={{ color: '#555' }}>
            <SkipNext />
          </IconButton>
        </Tooltip>

        <Typography variant="caption" sx={{ minWidth: 60, fontFamily: 'monospace', color: '#555' }}>
          {formatTime(currentTime)}
        </Typography>

        <Box sx={{ flex: 1, position: 'relative' }}>
          <Slider
            value={currentTime}
            min={0}
            max={duration || 1}
            step={0.01}
            onChange={handleSliderChange}
            size="small"
            sx={{
              color: '#1976d2',
              '& .MuiSlider-thumb': {
                width: 12,
                height: 12,
                '&:hover': {
                  boxShadow: '0 0 0 8px rgba(25,118,210,0.16)',
                },
              },
            }}
          />
        </Box>

        <Typography variant="caption" sx={{ minWidth: 60, fontFamily: 'monospace', color: '#555' }}>
          {formatTime(duration)}
        </Typography>

        <Chip
          label={`${currentFrame} / ${totalFrames}`}
          size="small"
          sx={{
            minWidth: 80,
            height: 24,
            fontSize: '0.65rem',
            fontFamily: 'monospace',
            bgcolor: '#f5f5f5',
          }}
        />

        <Chip
          label="30 FPS"
          size="small"
          sx={{
            height: 24,
            fontSize: '0.65rem',
            bgcolor: '#e8f5e9',
            color: '#2e7d32',
          }}
        />
      </Box>

      <Box
        sx={{
          width: '100%',
          height: 2,
          bgcolor: '#e0e0e0',
          borderRadius: 1,
          mt: 0.5,
          overflow: 'hidden',
        }}
      >
        <Box
          sx={{
            width: `${progress}%`,
            height: '100%',
            bgcolor: '#1976d2',
            transition: 'width 0.1s linear',
          }}
        />
      </Box>
    </Paper>
  );
};

export default VideoControls;