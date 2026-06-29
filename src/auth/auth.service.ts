import {
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as argon2 from 'argon2';

import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshToken } from './entities/refresh-token.entity';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,

    @InjectRepository(RefreshToken)
    private refreshRepo: Repository<RefreshToken>,
  ) {}

  async register(dto: RegisterDto, userAgent?: string) {
    const exists = await this.usersService.findByEmail(dto.email);

    if (exists) {
      throw new ConflictException('El correo ya existe');
    }

    const hash = await argon2.hash(dto.password);

    const user = await this.usersService.create({
      email: dto.email,
      password: hash,
    });

    return this.generateTokens(user.id, user.email, userAgent);
  }

  async login(dto: LoginDto, userAgent?: string) {
    const user = await this.usersService.findByEmail(dto.email);

    if (!user) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const valid = await argon2.verify(user.password, dto.password);

    if (!valid) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    return this.generateTokens(user.id, user.email, userAgent);
  }

  async refresh(refreshToken: string, userAgent?: string) {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh requerido');
    }

    try {
      const payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
      });

      const session = await this.refreshRepo.findOne({
        where: {
          id: payload.sessionId,
          userId: payload.sub,
        },
      });

      if (!session || session.revoked) {
        await this.refreshRepo.update(
          { userId: payload.sub },
          { revoked: true },
        );

        throw new UnauthorizedException('Refresh reutilizado o inválido');
      }

      const valid = await argon2.verify(session.hashedToken, refreshToken);

      if (!valid) {
        await this.refreshRepo.update(
          { userId: payload.sub },
          { revoked: true },
        );

        throw new UnauthorizedException('Refresh reutilizado o inválido');
      }

      session.revoked = true;
      await this.refreshRepo.save(session);

      const user = await this.usersService.findById(payload.sub);

      if (!user) {
        throw new UnauthorizedException('Usuario inválido');
      }

      return this.generateTokens(user.id, user.email, userAgent);
    } catch {
      throw new UnauthorizedException('Refresh inválido');
    }
  }

  async logout(refreshToken: string) {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh requerido');
    }

    try {
      const payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
      });

      await this.refreshRepo.update(
        {
          id: payload.sessionId,
          userId: payload.sub,
        },
        {
          revoked: true,
        },
      );

      return {
        message: 'Sesión cerrada correctamente',
      };
    } catch {
      throw new UnauthorizedException('Refresh inválido');
    }
  }

  async sessions(userId: string) {
    return this.refreshRepo.find({
      where: {
        userId,
        revoked: false,
      },
      select: {
        id: true,
        userId: true,
        userAgent: true,
        revoked: true,
        expiresAt: true,
        createdAt: true,
      },
      order: {
        createdAt: 'DESC',
      },
    });
  }

  private async generateTokens(
    userId: string,
    email: string,
    userAgent?: string,
  ) {
    const session = this.refreshRepo.create({
      userId,
      hashedToken: 'pendiente',
      userAgent: userAgent || undefined,
      revoked: false,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    const savedSession = await this.refreshRepo.save(session);

    const accessToken = await this.jwtService.signAsync(
      {
        sub: userId,
        email,
      },
      {
        secret: process.env.JWT_ACCESS_SECRET,
        expiresIn: '15m',
      },
    );

    const refreshToken = await this.jwtService.signAsync(
      {
        sub: userId,
        email,
        sessionId: savedSession.id,
      },
      {
        secret: process.env.JWT_REFRESH_SECRET,
        expiresIn: '7d',
      },
    );

    savedSession.hashedToken = await argon2.hash(refreshToken);
    await this.refreshRepo.save(savedSession);

    return {
      accessToken,
      refreshToken,
    };
  }
}