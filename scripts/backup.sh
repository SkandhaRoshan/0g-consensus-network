#!/bin/bash
BACKUP_DIR="/backups/consensus"
mkdir -p $BACKUP_DIR

# Backup PostgreSQL
docker exec consensus-postgres pg_dump -U consensus consensus_network > $BACKUP_DIR/db_$(date +%Y%m%d).sql

# Backup Redis
redis-cli SAVE
cp /var/lib/redis/dump.rdb $BACKUP_DIR/redis_$(date +%Y%m%d).rdb

# Upload to 0G Storage
cd $BACKUP_DIR
tar -czf backup_$(date +%Y%m%d).tar.gz *.sql *.rdb

# Keep only last 7 days
find $BACKUP_DIR -type f -mtime +7 -delete
