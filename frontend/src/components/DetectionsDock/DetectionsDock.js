import React, { useState } from 'react';
import {
  Paper,
  Box,
  Typography,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  TextField,
  InputAdornment,
  Chip,
  Collapse,
} from '@mui/material';
import { Delete, Search, FilterList } from '@mui/icons-material';

const DetectionsDock = ({ detections, annotations, onDelete }) => {
  const [filter, setFilter] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [expanded, setExpanded] = useState(false);

  const allItems = [...detections, ...annotations];
  const filteredItems = allItems.filter(item => {
    const matchClass = !filterClass || item.class === filterClass;
    const matchText = !filter || 
      item.class?.toLowerCase().includes(filter.toLowerCase()) ||
      item.timestamp?.includes(filter);
    return matchClass && matchText;
  });

  const classes = [...new Set(allItems.map(i => i.class).filter(Boolean))];

  return (
    <Paper sx={{ p: 1, height: '100%', overflow: 'auto', mt: 0.5, borderRadius: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
        <Typography variant="caption" sx={{ fontWeight: 'bold', fontSize: '0.7rem' }}>
          Detecções ({filteredItems.length})
        </Typography>
        <IconButton size="small" onClick={() => setExpanded(!expanded)} sx={{ p: 0.5 }}>
          <FilterList fontSize="small" />
        </IconButton>
      </Box>

      <Collapse in={expanded}>
        <TextField
          size="small"
          fullWidth
          placeholder="Filtrar..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          sx={{ mb: 0.5 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search fontSize="small" />
              </InputAdornment>
            ),
          }}
        />

        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mb: 0.5 }}>
          <Chip
            label="Todos"
            size="small"
            variant={!filterClass ? 'filled' : 'outlined'}
            onClick={() => setFilterClass('')}
            sx={{ fontSize: '0.6rem', height: 20 }}
          />
          {classes.slice(0, 8).map(cls => (
            <Chip
              key={cls}
              label={cls}
              size="small"
              variant={filterClass === cls ? 'filled' : 'outlined'}
              onClick={() => setFilterClass(filterClass === cls ? '' : cls)}
              sx={{ fontSize: '0.6rem', height: 20 }}
            />
          ))}
          {classes.length > 8 && (
            <Chip
              label={`+${classes.length - 8}`}
              size="small"
              variant="outlined"
              sx={{ fontSize: '0.6rem', height: 20 }}
            />
          )}
        </Box>
      </Collapse>

      <List dense sx={{ maxHeight: 300, overflow: 'auto', p: 0 }}>
        {filteredItems.slice(-30).reverse().map((item, index) => (
          <ListItem key={item.id || index} divider sx={{ p: 0.5 }}>
            <ListItemText
              primary={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <Typography variant="caption" sx={{ fontSize: '0.65rem' }}>
                    {item.class || 'Unknown'}
                  </Typography>
                  {item.confidence && (
                    <Chip
                      label={`${(item.confidence * 100).toFixed(0)}%`}
                      size="small"
                      sx={{ fontSize: '0.5rem', height: 16 }}
                    />
                  )}
                </Box>
              }
              secondary={
                <Typography variant="caption" sx={{ fontSize: '0.5rem', color: 'text.secondary' }}>
                  {item.timestamp?.slice(11, 19) || ''}
                </Typography>
              }
            />
            <ListItemSecondaryAction>
              <IconButton
                edge="end"
                size="small"
                onClick={() => onDelete(item.id)}
                sx={{ p: 0.5 }}
              >
                <Delete fontSize="small" sx={{ fontSize: '0.8rem' }} />
              </IconButton>
            </ListItemSecondaryAction>
          </ListItem>
        ))}
      </List>
    </Paper>
  );
};

export default DetectionsDock;