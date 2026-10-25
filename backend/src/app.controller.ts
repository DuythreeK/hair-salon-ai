import { Controller, Get, Res } from '@nestjs/common';
import { Response } from 'express';
import * as path from 'path';
import * as fs from 'fs';

@Controller()
export class AppController {
  private getPreviewFilePath(): string {
    const candidates = [
      path.resolve(process.cwd(), 'preview.html'),
      path.resolve(process.cwd(), '../preview.html'),
      path.resolve(__dirname, '../../preview.html'),
      path.resolve(__dirname, '../../../preview.html'),
    ];

    for (const filePath of candidates) {
      if (fs.existsSync(filePath)) {
        return filePath;
      }
    }
    return candidates[0];
  }

  @Get()
  getHome(@Res() res: Response) {
    res.sendFile(this.getPreviewFilePath());
  }

  @Get('preview')
  getPreview(@Res() res: Response) {
    res.sendFile(this.getPreviewFilePath());
  }
}
