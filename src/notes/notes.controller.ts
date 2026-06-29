import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { NotesService } from './notes.service';

import { JwtGuard } from '../auth/guards/jwt.guard';
import { GetUser } from '../auth/decorators/get-user.decorator';

import { CreateNoteDto } from './dto/create-note.dto';
import { UpdateNoteDto } from './dto/update-note.dto';

@UseGuards(JwtGuard)
@Controller('notes')
export class NotesController {
  constructor(private notesService: NotesService) {}

  @Post()
  create(
    @Body() dto: CreateNoteDto,
    @GetUser() user: any,
  ) {
    return this.notesService.create(dto, user.sub);
  }

  @Get()
  findAll(@GetUser() user: any) {
    return this.notesService.findAll(user.sub);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @GetUser() user: any,
  ) {
    return this.notesService.findOne(id, user.sub);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateNoteDto,
    @GetUser() user: any,
  ) {
    return this.notesService.update(id, dto, user.sub);
  }

  @Delete(':id')
  remove(
    @Param('id') id: string,
    @GetUser() user: any,
  ) {
    return this.notesService.remove(id, user.sub);
  }
}