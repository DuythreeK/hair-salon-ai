import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from 'typeorm';

export class CreateChatMessagesTable1710000000014 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'chat_messages',
        columns: [
          {
            name: 'id',
            type: 'bigint',
            unsigned: true,
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          {
            name: 'customerId',
            type: 'bigint',
            unsigned: true,
            isNullable: false,
          },
          {
            name: 'sessionId',
            type: 'varchar',
            length: '36',
            isNullable: false,
          },
          {
            name: 'senderRole',
            type: 'varchar',
            length: '20',
            isNullable: false,
          },
          {
            name: 'content',
            type: 'text',
            isNullable: false,
          },
          {
            name: 'createdAt',
            type: 'timestamp',
            isNullable: false,
            default: 'CURRENT_TIMESTAMP',
          },
        ],
        foreignKeys: [
          new TableForeignKey({
            name: 'FK_chat_messages_customerId',
            columnNames: ['customerId'],
            referencedTableName: 'customers',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
          }),
        ],
        indices: [
          new TableIndex({
            name: 'IDX_chat_messages_customer_session_created',
            columnNames: ['customerId', 'sessionId', 'createdAt'],
          }),
        ],
      }),
      true,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('chat_messages');
    if (table) {
      const foreignKey = table.foreignKeys.find(
        (fk) => fk.name === 'FK_chat_messages_customerId',
      );
      if (foreignKey) {
        await queryRunner.dropForeignKey('chat_messages', foreignKey);
      }
      const index = table.indices.find(
        (idx) => idx.name === 'IDX_chat_messages_customer_session_created',
      );
      if (index) {
        await queryRunner.dropIndex('chat_messages', index);
      }
    }
    await queryRunner.dropTable('chat_messages');
  }
}
