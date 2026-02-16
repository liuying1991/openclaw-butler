# Computer Butler Skill

电脑管家技能 - 全面管理系统，自动化处理各种事务

## 功能特性

### 核心能力
- **文件管理**: 搜索、整理、备份文件
- **系统监控**: CPU、内存、磁盘、网络状态
- **进程管理**: 查看和管理运行进程
- **自动化任务**: 创建定时任务、执行命令
- **磁盘清理**: 清理临时文件、缓存
- **报告生成**: 生成系统健康报告

### 操作列表

| 操作 | 描述 | 参数 |
|------|------|------|
| `fileSearch` | 文件搜索 | `{directory, pattern, recursive}` |
| `fileOrganize` | 文件整理 | `{sourceDir, rules}` |
| `systemStatus` | 系统状态 | `{}` |
| `processList` | 进程列表 | `{}` |
| `networkStatus` | 网络状态 | `{}` |
| `backupFiles` | 文件备份 | `{sourceDir, targetDir, files}` |
| `createTask` | 创建任务 | `{name, command, schedule}` |
| `runCommand` | 执行命令 | `{command, timeout, cwd}` |
| `diskCleanup` | 磁盘清理 | `{targets}` |
| `generateReport` | 生成报告 | `{type}` |

## 使用示例

### 示例1: 系统健康检查
```bash
node butler.js systemStatus
node butler.js generateReport '{"type":"daily"}'
```

### 示例2: 文件整理
```bash
node butler.js fileOrganize '{"sourceDir":"C:/Users/Administrator/Downloads"}'
```

### 示例3: 磁盘清理
```bash
node butler.js diskCleanup '{"targets":["temp","cache"]}'
```

### 示例4: 文件备份
```bash
node butler.js backupFiles '{"sourceDir":"C:/data","targetDir":"D:/backup"}'
```

## 能力等级

| 能力 | 等级 |
|------|------|
| 文件管理 | ⭐⭐⭐⭐⭐ |
| 系统监控 | ⭐⭐⭐⭐⭐ |
| 进程管理 | ⭐⭐⭐⭐ |
| 自动化任务 | ⭐⭐⭐⭐ |
| 磁盘清理 | ⭐⭐⭐⭐ |
| 报告生成 | ⭐⭐⭐⭐⭐ |

## 依赖

- Node.js >= 14
- Windows/Linux/macOS
