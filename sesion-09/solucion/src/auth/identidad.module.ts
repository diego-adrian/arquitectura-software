import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { CONFIGURACION, Configuracion } from '../config/configuracion';
import { UsuariosRepositorio } from '../usuarios/usuarios.repositorio';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

// Contexto Identidad: quién es el usuario y qué rol tiene.
@Module({
  imports: [
    // global: SesionGuard se usa en controladores de varios módulos y necesita JwtService en todos
    JwtModule.registerAsync({
      global: true,
      inject: [CONFIGURACION],
      useFactory: (config: Configuracion) => ({ secret: config.jwtSecreto, signOptions: { expiresIn: '2h' } }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, UsuariosRepositorio],
  exports: [UsuariosRepositorio], // API pública: buscar un usuario
})
export class IdentidadModule {}
