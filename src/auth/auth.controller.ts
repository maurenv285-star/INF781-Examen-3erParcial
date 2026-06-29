import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response, Request } from 'express';

import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtGuard } from './guards/jwt.guard';
import { GetUser } from './decorators/get-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const tokens = await this.authService.register(dto, req.headers['user-agent']);

    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/auth',
    });

    return tokens;
  }

  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const tokens = await this.authService.login(dto, req.headers['user-agent']);

    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/auth',
    });

    return tokens;
  }

  @Post('refresh')
  async refresh(
    @Body('refreshToken') bodyRefresh: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = bodyRefresh || req.cookies?.refreshToken;
    const tokens = await this.authService.refresh(
      refreshToken,
      req.headers['user-agent'],
    );

    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/auth',
    });

    return tokens;
  }

  @Post('logout')
  async logout(
    @Body('refreshToken') bodyRefresh: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = bodyRefresh || req.cookies?.refreshToken;
    const result = await this.authService.logout(refreshToken);

    res.clearCookie('refreshToken', {
      path: '/auth',
    });

    return result;
  }

  @UseGuards(JwtGuard)
  @Get('sessions')
  sessions(@GetUser() user: any) {
    return this.authService.sessions(user.sub);
  }

  @UseGuards(JwtGuard)
  @Get('me')
  me(@GetUser() user: any) {
    return user;
  }
}