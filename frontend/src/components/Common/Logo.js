import React from 'react';
import { Box } from '@mui/material';

const Logo = ({ 
  size = 40, 
  variant = 'full',  // 'full' (completo) ou 'icon' (apenas ícone)
  onClick = null,
}) => {
  // Escolher qual logo usar baseado na variante
  const logoFile = variant === 'full' 
    ? '/icons/isea_icon_completo.png' 
    : '/icons/isea_icon.png';

  return (
    <Box 
      sx={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        cursor: onClick ? 'pointer' : 'default',
      }}
      onClick={onClick}
    >
      <img 
        src={logoFile} 
        alt="iSEA"
        style={{ 
          height: size, 
          width: 'auto',
          maxWidth: variant === 'full' ? size * 5 : size,
          maxHeight: size,
          objectFit: 'contain',
        }}
        onError={(e) => {
          e.target.style.display = 'none';
          const parent = e.target.parentElement;
          const text = document.createElement('span');
          text.textContent = variant === 'full' ? 'iSEA' : '🐠';
          text.style.fontSize = size * 0.6 + 'px';
          text.style.fontWeight = 'bold';
          text.style.color = '#1976d2';
          parent.appendChild(text);
        }}
      />
    </Box>
  );
};

export default Logo;