import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Socket } from 'socket.io';
import { User } from '../../users/entities/user.entity';

@Injectable()
export class WsJwtAuthGuard implements CanActivate {
  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const client: Socket = context.switchToWs().getClient();
    const token = this.extractTokenFromSocket(client);

    if (!token) {
      client.emit('error', { message: 'Unauthorized: No token provided' });
      client.disconnect();
      return false;
    }

    try {
      const secret = this.configService.get<string>('JWT_SECRET') || 'your-secret-key';
      const payload = this.jwtService.verify(token, { secret });
      
      // Get user info from database
      const user = await this.userRepository.findOne({
        where: { uid: payload.sub },
        select: ['uid', 'uname', 'ufulllname', 'uavatar'],
      });

      if (!user) {
        client.emit('error', { message: 'User not found' });
        client.disconnect();
        return false;
      }
      
      // Attach full user info to socket
      client.data.user = {
        id: user.uid,
        type: 'user',
        name: user.ufulllname || user.uname || 'User',
        avatar: user.uavatar || null,
      };
      
      return true;
    } catch (error) {
      client.emit('error', { message: 'Unauthorized: Invalid token' });
      client.disconnect();
      return false;
    }
  }

  private extractTokenFromSocket(client: Socket): string | null {
    // Try to get token from handshake auth
    const token = client.handshake.auth?.token || client.handshake.headers?.authorization?.replace('Bearer ', '');
    
    // Try to get from cookies
    if (!token && client.handshake.headers?.cookie) {
      const cookies = client.handshake.headers.cookie.split(';').reduce((acc, cookie) => {
        const [key, value] = cookie.trim().split('=');
        acc[key] = value;
        return acc;
      }, {} as Record<string, string>);
      
      return cookies['access_token'] || cookies['refresh_token'] || null;
    }
    
    return token || null;
  }
}
