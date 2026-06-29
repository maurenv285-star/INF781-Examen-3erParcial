import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Note } from './entities/note.entity';
import { CreateNoteDto } from './dto/create-note.dto';
import { UpdateNoteDto } from './dto/update-note.dto';

@Injectable()
export class NotesService {
  constructor(
    @InjectRepository(Note)
    private notesRepository: Repository<Note>,
  ) {}

  create(dto: CreateNoteDto, ownerId: string) {
    const note = this.notesRepository.create({
      ...dto,
      ownerId,
    });

    return this.notesRepository.save(note);
  }

  findAll(ownerId: string) {
    return this.notesRepository.find({
      where: { ownerId },
      order: {
        createdAt: 'DESC',
      },
    });
  }

  async findOne(id: string, ownerId: string) {
    const note = await this.notesRepository.findOne({
      where: {
        id,
        ownerId,
      },
    });

    if (!note) {
      throw new NotFoundException('Nota no encontrada');
    }

    return note;
  }

  async update(id: string, dto: UpdateNoteDto, ownerId: string) {
    const note = await this.findOne(id, ownerId);

    Object.assign(note, dto);

    return this.notesRepository.save(note);
  }

  async remove(id: string, ownerId: string) {
    const note = await this.findOne(id, ownerId);

    await this.notesRepository.remove(note);

    return {
      message: 'Nota eliminada',
    };
  }
}