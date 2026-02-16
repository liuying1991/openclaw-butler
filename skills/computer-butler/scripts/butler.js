const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

class ComputerButler {
    constructor() {
        this.platform = os.platform();
        this.homeDir = os.homedir();
        this.tempDir = os.tmpdir();
    }

    async fileSearch(params) {
        const directory = params.directory || this.homeDir;
        const pattern = params.pattern || '*';
        const recursive = params.recursive !== false;
        
        try {
            const files = [];
            
            const searchDir = (dir) => {
                try {
                    const entries = fs.readdirSync(dir, { withFileTypes: true });
                    for (const entry of entries) {
                        const fullPath = path.join(dir, entry.name);
                        if (entry.isDirectory() && recursive) {
                            searchDir(fullPath);
                        } else if (entry.isFile()) {
                            if (pattern === '*' || entry.name.includes(pattern.replace(/\*/g, ''))) {
                                files.push(fullPath);
                            }
                        }
                    }
                } catch {}
            };
            
            if (fs.existsSync(directory)) {
                searchDir(directory);
            }
            
            return {
                status: 'success',
                action: 'fileSearch',
                directory: directory,
                pattern: pattern,
                count: files.length,
                files: files.slice(0, 100)
            };
        } catch (e) {
            return { status: 'error', action: 'fileSearch', message: e.message };
        }
    }

    async fileOrganize(params) {
        const sourceDir = params.sourceDir || path.join(this.homeDir, 'Downloads');
        const rules = params.rules || {
            'Images': ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.svg'],
            'Documents': ['.pdf', '.doc', '.docx', '.txt', '.xls', '.xlsx', '.ppt', '.pptx'],
            'Videos': ['.mp4', '.avi', '.mkv', '.mov', '.wmv'],
            'Music': ['.mp3', '.wav', '.flac', '.aac'],
            'Archives': ['.zip', '.rar', '.7z', '.tar', '.gz'],
            'Programs': ['.exe', '.msi', '.dmg', '.app']
        };
        
        try {
            const results = { moved: 0, skipped: 0, errors: [], details: [] };
            
            for (const [category, extensions] of Object.entries(rules)) {
                const categoryDir = path.join(sourceDir, category);
                if (!fs.existsSync(categoryDir)) {
                    fs.mkdirSync(categoryDir, { recursive: true });
                }
            }
            
            const files = fs.readdirSync(sourceDir);
            
            for (const file of files) {
                const filePath = path.join(sourceDir, file);
                const stat = fs.statSync(filePath);
                
                if (stat.isDirectory()) continue;
                
                const ext = path.extname(file).toLowerCase();
                let moved = false;
                
                for (const [category, extensions] of Object.entries(rules)) {
                    if (extensions.includes(ext)) {
                        const destDir = path.join(sourceDir, category);
                        const destPath = path.join(destDir, file);
                        
                        try {
                            fs.renameSync(filePath, destPath);
                            results.moved++;
                            results.details.push({ file, category, status: 'moved' });
                            moved = true;
                            break;
                        } catch (e) {
                            results.errors.push({ file, error: e.message });
                        }
                    }
                }
                
                if (!moved) {
                    results.skipped++;
                }
            }
            
            return {
                status: 'success',
                action: 'fileOrganize',
                sourceDir: sourceDir,
                results: results
            };
        } catch (e) {
            return { status: 'error', action: 'fileOrganize', message: e.message };
        }
    }

    async systemStatus(params) {
        try {
            const cpus = os.cpus();
            const totalMemory = os.totalmem();
            const freeMemory = os.freemem();
            const usedMemory = totalMemory - freeMemory;
            
            let diskUsage = {};
            if (this.platform === 'win32') {
                try {
                    const result = execSync('wmic logicaldisk get size,freespace,caption', { encoding: 'utf8' });
                    const lines = result.trim().split('\n').slice(1);
                    for (const line of lines) {
                        const parts = line.trim().split(/\s+/);
                        if (parts.length >= 3) {
                            const drive = parts[0];
                            const freeSpace = parseInt(parts[1]) || 0;
                            const totalSize = parseInt(parts[2]) || 0;
                            diskUsage[drive] = {
                                total: totalSize,
                                free: freeSpace,
                                used: totalSize - freeSpace,
                                usedPercent: totalSize > 0 ? ((totalSize - freeSpace) / totalSize * 100).toFixed(1) : 0
                            };
                        }
                    }
                } catch {}
            } else {
                try {
                    const result = execSync('df -B1 2>/dev/null | tail -n +2', { encoding: 'utf8' });
                    const lines = result.trim().split('\n');
                    for (const line of lines) {
                        const parts = line.trim().split(/\s+/);
                        if (parts.length >= 6) {
                            const filesystem = parts[0];
                            const totalSize = parseInt(parts[1]) || 0;
                            const used = parseInt(parts[2]) || 0;
                            const freeSpace = parseInt(parts[3]) || 0;
                            const mountPoint = parts[5];
                            
                            if (mountPoint && !mountPoint.startsWith('/snap') && !mountPoint.startsWith('/dev')) {
                                diskUsage[mountPoint] = {
                                    filesystem: filesystem,
                                    total: totalSize,
                                    free: freeSpace,
                                    used: used,
                                    usedPercent: totalSize > 0 ? (used / totalSize * 100).toFixed(1) : 0
                                };
                            }
                        }
                    }
                } catch {}
            }
            
            const uptime = os.uptime();
            const loadAvg = os.loadavg();
            
            return {
                status: 'success',
                action: 'systemStatus',
                platform: this.platform,
                hostname: os.hostname(),
                username: os.userInfo().username,
                cpu: {
                    model: cpus[0]?.model || 'Unknown',
                    cores: cpus.length,
                    speed: cpus[0]?.speed || 0
                },
                memory: {
                    total: totalMemory,
                    free: freeMemory,
                    used: usedMemory,
                    usedPercent: (usedMemory / totalMemory * 100).toFixed(1)
                },
                disk: diskUsage,
                uptime: {
                    seconds: uptime,
                    hours: (uptime / 3600).toFixed(1),
                    days: (uptime / 86400).toFixed(1)
                },
                loadAverage: loadAvg,
                timestamp: new Date().toISOString()
            };
        } catch (e) {
            return { status: 'error', action: 'systemStatus', message: e.message };
        }
    }

    async processList(params) {
        try {
            let command;
            if (this.platform === 'win32') {
                command = 'tasklist /fo csv /nh';
            } else {
                command = 'ps aux --sort=-%mem | head -20';
            }
            
            const result = execSync(command, { encoding: 'utf8', timeout: 10000 });
            const processes = [];
            
            if (this.platform === 'win32') {
                const lines = result.trim().split('\n');
                for (const line of lines) {
                    const match = line.match(/"([^"]+)","([^"]+)","([^"]+)","([^"]+)"/);
                    if (match) {
                        processes.push({
                            name: match[1],
                            pid: match[2],
                            memory: match[5] || 'N/A'
                        });
                    }
                }
            } else {
                const lines = result.trim().split('\n').slice(1);
                for (const line of lines) {
                    const parts = line.trim().split(/\s+/);
                    if (parts.length >= 11) {
                        processes.push({
                            user: parts[0],
                            pid: parts[1],
                            cpu: parts[2],
                            mem: parts[3],
                            command: parts.slice(10).join(' ').substring(0, 50)
                        });
                    }
                }
            }
            
            return {
                status: 'success',
                action: 'processList',
                count: processes.length,
                processes: processes.slice(0, 20)
            };
        } catch (e) {
            return { status: 'error', action: 'processList', message: e.message };
        }
    }

    async networkStatus(params) {
        try {
            const interfaces = os.networkInterfaces();
            const networkInfo = [];
            
            for (const [name, addrs] of Object.entries(interfaces)) {
                for (const addr of addrs) {
                    if (addr.family === 'IPv4' && !addr.internal) {
                        networkInfo.push({
                            interface: name,
                            address: addr.address,
                            netmask: addr.netmask,
                            mac: addr.mac
                        });
                    }
                }
            }
            
            let connectivity = false;
            try {
                execSync('ping -n 1 8.8.8.8', { timeout: 5000 });
                connectivity = true;
            } catch {}
            
            return {
                status: 'success',
                action: 'networkStatus',
                interfaces: networkInfo,
                connectivity: connectivity,
                hostname: os.hostname()
            };
        } catch (e) {
            return { status: 'error', action: 'networkStatus', message: e.message };
        }
    }

    async backupFiles(params) {
        const sourceDir = params.sourceDir;
        const targetDir = params.targetDir;
        const files = params.files || [];
        
        if (!sourceDir || !targetDir) {
            return { status: 'error', action: 'backupFiles', message: 'sourceDir and targetDir required' };
        }
        
        try {
            if (!fs.existsSync(targetDir)) {
                fs.mkdirSync(targetDir, { recursive: true });
            }
            
            const results = { success: 0, failed: 0, details: [] };
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const backupDir = path.join(targetDir, `backup_${timestamp}`);
            
            fs.mkdirSync(backupDir, { recursive: true });
            
            const filesToBackup = files.length > 0 ? files : fs.readdirSync(sourceDir);
            
            for (const file of filesToBackup) {
                const srcPath = path.join(sourceDir, file);
                const destPath = path.join(backupDir, file);
                
                try {
                    if (fs.existsSync(srcPath)) {
                        const stat = fs.statSync(srcPath);
                        if (stat.isDirectory()) {
                            this.copyDir(srcPath, destPath);
                        } else {
                            fs.copyFileSync(srcPath, destPath);
                        }
                        results.success++;
                        results.details.push({ file, status: 'success' });
                    }
                } catch (e) {
                    results.failed++;
                    results.details.push({ file, status: 'failed', error: e.message });
                }
            }
            
            return {
                status: 'success',
                action: 'backupFiles',
                sourceDir: sourceDir,
                backupDir: backupDir,
                results: results
            };
        } catch (e) {
            return { status: 'error', action: 'backupFiles', message: e.message };
        }
    }

    copyDir(src, dest) {
        fs.mkdirSync(dest, { recursive: true });
        const entries = fs.readdirSync(src, { withFileTypes: true });
        
        for (const entry of entries) {
            const srcPath = path.join(src, entry.name);
            const destPath = path.join(dest, entry.name);
            
            if (entry.isDirectory()) {
                this.copyDir(srcPath, destPath);
            } else {
                fs.copyFileSync(srcPath, destPath);
            }
        }
    }

    async createTask(params) {
        const name = params.name;
        const command = params.command;
        const schedule = params.schedule;
        
        if (!name || !command) {
            return { status: 'error', action: 'createTask', message: 'name and command required' };
        }
        
        try {
            let result;
            if (this.platform === 'win32') {
                const taskCmd = `schtasks /create /tn "${name}" /tr "${command}" /sc ${schedule || 'once'} /f`;
                result = execSync(taskCmd, { encoding: 'utf8' });
            } else {
                const cronExpr = schedule || '0 0 * * *';
                const cronCmd = `(crontab -l 2>/dev/null; echo "${cronExpr} ${command}") | crontab -`;
                result = execSync(cronCmd, { encoding: 'utf8' });
            }
            
            return {
                status: 'success',
                action: 'createTask',
                name: name,
                command: command,
                schedule: schedule,
                output: result
            };
        } catch (e) {
            return { status: 'error', action: 'createTask', message: e.message };
        }
    }

    async runCommand(params) {
        const command = params.command;
        const timeout = params.timeout || 30000;
        const cwd = params.cwd || process.cwd();
        
        if (!command) {
            return { status: 'error', action: 'runCommand', message: 'command required' };
        }
        
        try {
            const result = execSync(command, { 
                encoding: 'utf8', 
                timeout: timeout,
                cwd: cwd,
                maxBuffer: 10 * 1024 * 1024
            });
            
            return {
                status: 'success',
                action: 'runCommand',
                command: command,
                output: result.substring(0, 5000),
                exitCode: 0
            };
        } catch (e) {
            return {
                status: 'error',
                action: 'runCommand',
                command: command,
                message: e.message,
                output: e.stdout?.substring(0, 2000) || '',
                exitCode: e.status || 1
            };
        }
    }

    async diskCleanup(params) {
        const targets = params.targets || ['temp', 'cache', 'recycle'];
        const results = { cleaned: 0, freed: 0, details: [] };
        
        try {
            for (const target of targets) {
                let targetPath;
                
                switch (target) {
                    case 'temp':
                        targetPath = this.tempDir;
                        break;
                    case 'cache':
                        targetPath = this.platform === 'win32' 
                            ? path.join(this.homeDir, 'AppData', 'Local', 'Temp')
                            : path.join(this.homeDir, '.cache');
                        break;
                    case 'recycle':
                        if (this.platform === 'win32') {
                            execSync('rd /s /q %systemdrive%\\$Recycle.bin', { encoding: 'utf8' });
                            results.details.push({ target: 'recycle', status: 'cleaned' });
                        }
                        continue;
                    default:
                        continue;
                }
                
                if (targetPath && fs.existsSync(targetPath)) {
                    const beforeSize = this.getDirSize(targetPath);
                    const files = fs.readdirSync(targetPath);
                    
                    for (const file of files) {
                        try {
                            const filePath = path.join(targetPath, file);
                            const stat = fs.statSync(filePath);
                            if (stat.isFile() && Date.now() - stat.mtimeMs > 86400000) {
                                fs.unlinkSync(filePath);
                                results.cleaned++;
                            }
                        } catch {}
                    }
                    
                    const afterSize = this.getDirSize(targetPath);
                    results.freed += beforeSize - afterSize;
                    results.details.push({ target, beforeSize, afterSize, freed: beforeSize - afterSize });
                }
            }
            
            return {
                status: 'success',
                action: 'diskCleanup',
                results: results
            };
        } catch (e) {
            return { status: 'error', action: 'diskCleanup', message: e.message };
        }
    }

    getDirSize(dirPath) {
        let size = 0;
        try {
            const files = fs.readdirSync(dirPath);
            for (const file of files) {
                const filePath = path.join(dirPath, file);
                const stat = fs.statSync(filePath);
                if (stat.isDirectory()) {
                    size += this.getDirSize(filePath);
                } else {
                    size += stat.size;
                }
            }
        } catch {}
        return size;
    }

    async generateReport(params) {
        const type = params.type || 'daily';
        
        try {
            const systemStatus = await this.systemStatus({});
            const networkStatus = await this.networkStatus({});
            const processList = await this.processList({});
            
            const report = {
                type: type,
                generatedAt: new Date().toISOString(),
                system: {
                    hostname: systemStatus.hostname,
                    platform: systemStatus.platform,
                    uptime: systemStatus.uptime,
                    cpu: systemStatus.cpu,
                    memory: {
                        total: Math.round(systemStatus.memory.total / 1024 / 1024 / 1024) + ' GB',
                        usedPercent: systemStatus.memory.usedPercent + '%'
                    }
                },
                network: {
                    connectivity: networkStatus.connectivity,
                    interfaces: networkStatus.interfaces.length
                },
                topProcesses: processList.processes.slice(0, 5),
                recommendations: []
            };
            
            if (parseFloat(systemStatus.memory.usedPercent) > 80) {
                report.recommendations.push('内存使用率较高，建议关闭不必要的程序');
            }
            
            if (systemStatus.disk) {
                for (const [drive, info] of Object.entries(systemStatus.disk)) {
                    if (parseFloat(info.usedPercent) > 90) {
                        report.recommendations.push(`${drive} 磁盘空间不足，建议清理`);
                    }
                }
            }
            
            return {
                status: 'success',
                action: 'generateReport',
                report: report
            };
        } catch (e) {
            return { status: 'error', action: 'generateReport', message: e.message };
        }
    }
}

const butler = new ComputerButler();

async function main() {
    const action = process.argv[2];
    let params = {};
    
    if (process.argv[3]) {
        try {
            if (fs.existsSync(process.argv[3])) {
                params = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
            } else {
                params = JSON.parse(process.argv[3]);
            }
        } catch (e) {
            params = {};
        }
    }

    let result;

    switch (action) {
        case 'fileSearch':
            result = await butler.fileSearch(params);
            break;
        case 'fileOrganize':
            result = await butler.fileOrganize(params);
            break;
        case 'systemStatus':
            result = await butler.systemStatus(params);
            break;
        case 'processList':
            result = await butler.processList(params);
            break;
        case 'networkStatus':
            result = await butler.networkStatus(params);
            break;
        case 'backupFiles':
            result = await butler.backupFiles(params);
            break;
        case 'createTask':
            result = await butler.createTask(params);
            break;
        case 'runCommand':
            result = await butler.runCommand(params);
            break;
        case 'diskCleanup':
            result = await butler.diskCleanup(params);
            break;
        case 'generateReport':
            result = await butler.generateReport(params);
            break;
        default:
            result = { status: 'error', message: 'Unknown action: ' + action };
    }

    console.log(JSON.stringify(result, null, 2));
    process.exit(0);
}

main().catch(e => {
    console.log(JSON.stringify({ status: 'error', message: e.message }));
    process.exit(1);
});
