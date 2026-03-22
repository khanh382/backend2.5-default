import { ConfigService } from '@nestjs/config';

export const mongodbConfig = (configService: ConfigService) => {
  const uri = configService.get<string>('MONGODB_URI') || 'mongodb://localhost:27017/usda_chat';
  
  return {
    uri,
    // Optional: Add connection options
    // useNewUrlParser: true,
    // useUnifiedTopology: true,
  };
};
