import { Controller, Get, Res } from '@nestjs/common';
import { Response } from 'express';
import * as path from 'path';
import * as fs from 'fs';

@Controller()
export class AppController {
  private getPreviewFilePath(fileName = 'preview_backend.html'): string {
    const candidates = [
      path.resolve(process.cwd(), fileName),
      path.resolve(process.cwd(), `../${fileName}`),
      path.resolve(__dirname, `../../${fileName}`),
      path.resolve(__dirname, `../../../${fileName}`),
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
    res.sendFile(this.getPreviewFilePath('preview_backend.html'));
  }

  @Get('preview_backend')
  getPreviewBackend(@Res() res: Response) {
    res.sendFile(this.getPreviewFilePath('preview_backend.html'));
  }

  @Get('preview')
  getPreview(@Res() res: Response) {
    res.sendFile(this.getPreviewFilePath('preview.html'));
  }
}
