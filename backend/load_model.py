import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from app.database import SessionLocal
from app.models import User, UserModel
import uuid
from pathlib import Path
from ultralytics import YOLO

def load_model_for_user(username, model_path):
    db = SessionLocal()
    
    try:
        user = db.query(User).filter(User.username == username).first()
        if not user:
            print(f'❌ Usuário {username} não encontrado!')
            users = db.query(User).all()
            print('Usuários disponíveis:')
            for u in users:
                print(f'  - {u.username}')
            return
        
        model_path = Path(model_path)
        if not model_path.exists():
            print(f'❌ Modelo não encontrado: {model_path}')
            return
        
        try:
            model = YOLO(str(model_path))
            classes = list(model.names.values())
            print(f'✅ Classes carregadas do modelo: {len(classes)}')
            print(f'   {", ".join(classes[:10])}...')
        except Exception as e:
            print(f'❌ Erro ao carregar modelo: {e}')
            return
        
        # Desativar modelos anteriores do usuário
        db.query(UserModel).filter(
            UserModel.user_id == user.id,
            UserModel.is_active == True
        ).update({'is_active': False})
        
        # Verificar se já existe um modelo com este nome
        existing = db.query(UserModel).filter(
            UserModel.user_id == user.id,
            UserModel.name == 'corais.pt'
        ).first()
        
        if existing:
            # Atualizar existente
            existing.file_path = str(model_path)
            existing.classes = classes
            existing.is_active = True
            print(f'✅ Modelo atualizado para o usuário {username}!')
        else:
            # Criar novo modelo
            new_model = UserModel(
                id=str(uuid.uuid4()),
                user_id=user.id,
                name='corais.pt',
                file_path=str(model_path),
                model_type='yolo',
                framework='ultralytics',
                classes=classes,
                is_active=True,
                is_public=False
            )
            db.add(new_model)
            print(f'✅ Modelo criado para o usuário {username}!')
        
        db.commit()
        print(f'   Classes: {len(classes)}')
        
    except Exception as e:
        print(f'❌ Erro: {e}')
        db.rollback()
    finally:
        db.close()

if __name__ == '__main__':
    username = 'teste_api'
    model_path = 'uploads/models/corais.pt'
    
    if not Path(model_path).exists():
        model_path = 'models/corais.pt'
    
    load_model_for_user(username, model_path)
