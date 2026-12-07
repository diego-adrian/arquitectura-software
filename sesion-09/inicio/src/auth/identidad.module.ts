import { Module } from '@nestjs/common';
import { UsuariosRepositorio } from '../usuarios/usuarios.repositorio';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

// Contexto Identidad: quién es el usuario y qué rol tiene.
@Module({
  controllers: [AuthController],
  providers: [AuthService, UsuariosRepositorio],
  exports: [UsuariosRepositorio], // API pública: buscar un usuario
})
export class IdentidadModule {}
