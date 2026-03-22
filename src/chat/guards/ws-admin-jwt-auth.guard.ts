import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Socket } from 'socket.io';
import { Admin } from '../../admins/entities/admin.entity';

@Injectable()
export class WsAdminJwtAuthGuard implements CanActivate {
  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
    @InjectRepository(Admin)
    private adminRepository: Repository<Admin>,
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
      
      // Get admin info from database
      const admin = await this.adminRepository.findOne({
        where: { admin_id: payload.sub },
        select: ['admin_id', 'admin_fullname', 'admin_avatar'],
      });

      if (!admin) {
        client.emit('error', { message: 'Admin not found' });
        client.disconnect();
        return false;
      }
      
      // Attach full admin info to socket
      client.data.user = {
        id: admin.admin_id,
        type: 'admin',
        name: admin.admin_fullname || 'Admin',
        avatar: admin.admin_avatar || null,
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
      
      return cookies['admin_access_token'] || cookies['admin_refresh_token'] || null;
    }
    
    return token || null;
  }
}
