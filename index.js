const { Client, LocalAuth } = require('whatsapp-web.js');
const cron = require('node-cron');
const qrcode = require('qrcode-terminal');
const readline = require('readline');
const fs = require('fs');
const chrono = require('chrono-node');
const axios = require('axios');
const config = require('./config');

// Initialize WhatsApp client with local authentication
const client = new Client({
    authStrategy: new LocalAuth()
});

// Event: QR Code generation
client.on('qr', (qr) => {
    console.log('QR Code received. Please scan with your WhatsApp mobile app:');
    console.log('');
    qrcode.generate(qr, { small: true });
    console.log('\nIf the QR code above is not clear, you can also use this text version:');
    console.log(qr);
});

// Event: Client ready
client.on('ready', async () => {
    console.log('WhatsApp client is ready!');
    console.log('Bot initialized and ready to send scheduled messages.');
    
    // List groups and prompt for selection
    await selectGroup();
});

// Event: Authentication success
client.on('authenticated', () => {
    console.log('Authentication successful!');
});

// Event: Authentication failure
client.on('auth_failure', (message) => {
    console.error('Authentication failed:', message);
});

// Event: Client disconnected
client.on('disconnected', (reason) => {
    console.log('Client disconnected:', reason);
});

// Function to select a group interactively
async function selectGroup() {
    try {
        const chats = await client.getChats();
        const groups = chats.filter(chat => chat.isGroup);
        
        if (groups.length === 0) {
            console.log('No groups found in your WhatsApp chats.');
            return;
        }
        
        console.log('\n--- Available Groups ---');
        groups.forEach((group, index) => {
            console.log(`${index + 1}. ${group.name}`);
        });
        
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });
        
        rl.question('\nSelect a group by number (or press Enter to use current config): ', (answer) => {
            rl.close();
            
            if (answer.trim() === '') {
                console.log('Using current group configuration...');
                promptScheduleTime();
                return;
            }
            
            const groupIndex = parseInt(answer) - 1;
            
            if (groupIndex >= 0 && groupIndex < groups.length) {
                const selectedGroup = groups[groupIndex];
                console.log(`Selected group: ${selectedGroup.name}`);
                console.log(`Group ID: ${selectedGroup.id._serialized}`);
                
                // Update config file with selected group
                updateConfig(selectedGroup.id._serialized);
                promptScheduleTime();
            } else {
                console.log('Invalid selection. Using current config...');
                promptScheduleTime();
            }
        });
        
    } catch (error) {
        console.error('Error listing groups:', error);
        startBot();
    }
}

// Function to update config file with selected group ID
function updateConfig(groupId) {
    try {
        let configContent = fs.readFileSync('./config.js', 'utf8');
        
        // Replace the targetGroupId value
        configContent = configContent.replace(
            /targetGroupId:\s*['"][^'"]*['"]/,
            `targetGroupId: '${groupId}'`
        );
        
        fs.writeFileSync('./config.js', configContent);
        console.log('Config file updated with selected group ID.');
        
        // Reload config
        delete require.cache[require.resolve('./config')];
        Object.assign(config, require('./config'));
        
    } catch (error) {
        console.error('Error updating config file:', error);
    }
}

// Function to prompt for schedule time
function promptScheduleTime() {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });
    
    console.log('\n--- Schedule Configuration ---');
    console.log('Examples of natural language scheduling:');
    console.log('• "every 5 minutes"');
    console.log('• "daily at 9 AM"');
    console.log('• "every monday at 2:30 PM"');
    console.log('• "every hour"');
    console.log('• "at 3 PM every day"');
    console.log('• "every 30 seconds"');
    console.log('• "twice a day at 9 AM and 6 PM"');
    
    rl.question('\nEnter when to send the message (or press Enter to use current schedule): ', (answer) => {
        rl.close();
        
        if (answer.trim() === '') {
            console.log('Using current schedule configuration...');
            startBot();
            return;
        }
        
        const cronExpression = convertToCron(answer.trim());
        
        if (cronExpression) {
            console.log(`Converted to cron: ${cronExpression}`);
            updateScheduleConfig(cronExpression);
            startBot();
        } else {
            console.log('Could not parse the schedule. Using current configuration...');
            startBot();
        }
    });
}

// Function to convert natural language to cron expression
function convertToCron(input) {
    const inputLower = input.toLowerCase();
    
    // Handle interval patterns (every X minutes/hours/seconds)
    if (inputLower.includes('every') && inputLower.includes('minute')) {
        const match = inputLower.match(/every\s+(\d+)\s+minutes?/);
        if (match) {
            const minutes = parseInt(match[1]);
            return `0 */${minutes} * * * *`;
        }
        if (inputLower.includes('minute') && !inputLower.match(/\d/)) {
            return '0 * * * * *'; // every minute
        }
    }
    
    if (inputLower.includes('every') && inputLower.includes('hour')) {
        const match = inputLower.match(/every\s+(\d+)\s+hours?/);
        if (match) {
            const hours = parseInt(match[1]);
            return `0 0 */${hours} * * *`;
        }
        if (inputLower.includes('hour') && !inputLower.match(/\d/)) {
            return '0 0 * * * *'; // every hour
        }
    }
    
    if (inputLower.includes('every') && inputLower.includes('second')) {
        const match = inputLower.match(/every\s+(\d+)\s+seconds?/);
        if (match) {
            const seconds = parseInt(match[1]);
            return `*/${seconds} * * * * *`;
        }
    }
    
    // Handle daily patterns
    if (inputLower.includes('daily') || inputLower.includes('every day')) {
        const timeMatch = inputLower.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
        if (timeMatch) {
            let hour = parseInt(timeMatch[1]);
            const minute = timeMatch[2] ? parseInt(timeMatch[2]) : 0;
            const ampm = timeMatch[3];
            
            if (ampm === 'pm' && hour !== 12) hour += 12;
            if (ampm === 'am' && hour === 12) hour = 0;
            
            return `0 ${minute} ${hour} * * *`;
        }
        return '0 0 9 * * *'; // default to 9 AM
    }
    
    // Handle weekday patterns
    const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    for (let i = 0; i < weekdays.length; i++) {
        if (inputLower.includes(weekdays[i])) {
            const timeMatch = inputLower.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
            if (timeMatch) {
                let hour = parseInt(timeMatch[1]);
                const minute = timeMatch[2] ? parseInt(timeMatch[2]) : 0;
                const ampm = timeMatch[3];
                
                if (ampm === 'pm' && hour !== 12) hour += 12;
                if (ampm === 'am' && hour === 12) hour = 0;
                
                return `0 ${minute} ${hour} * * ${i}`;
            }
            return `0 0 9 * * ${i}`; // default to 9 AM on that weekday
        }
    }
    
    // Handle "at X PM/AM" patterns
    const timeOnlyMatch = inputLower.match(/(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)/);
    if (timeOnlyMatch) {
        let hour = parseInt(timeOnlyMatch[1]);
        const minute = timeOnlyMatch[2] ? parseInt(timeOnlyMatch[2]) : 0;
        const ampm = timeOnlyMatch[3];
        
        if (ampm === 'pm' && hour !== 12) hour += 12;
        if (ampm === 'am' && hour === 12) hour = 0;
        
        return `0 ${minute} ${hour} * * *`;
    }
    
    // Handle "twice a day" patterns
    if (inputLower.includes('twice a day')) {
        return '0 0 9,18 * * *'; // 9 AM and 6 PM
    }
    
    // Try using chrono-node as fallback for complex patterns
    try {
        const parsed = chrono.parseDate(input);
        if (parsed) {
            const date = new Date(parsed);
            return `0 ${date.getMinutes()} ${date.getHours()} ${date.getDate()} ${date.getMonth() + 1} *`;
        }
    } catch (error) {
        // Fallback failed
    }
    
    return null;
}

// Function to update schedule in config file
function updateScheduleConfig(cronExpression) {
    try {
        let configContent = fs.readFileSync('./config.js', 'utf8');
        
        // Replace the schedule value
        configContent = configContent.replace(
            /schedule:\s*['"][^'"]*['"]/,
            `schedule: '${cronExpression}'`
        );
        
        fs.writeFileSync('./config.js', configContent);
        console.log('Schedule updated in config file.');
        
        // Reload config
        delete require.cache[require.resolve('./config')];
        Object.assign(config, require('./config'));
        
    } catch (error) {
        console.error('Error updating schedule in config file:', error);
    }
}

// Function to fetch countdown time from Silksong countdown website
async function fetchCountdownTime() {
    try {
        console.log('Fetching countdown time from silksongcountdown.pages.dev...');
        
        // First fetch the JavaScript file that contains the countdown logic
        const jsResponse = await axios.get('https://silksongcountdown.pages.dev/index.js', {
            timeout: 10000,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
        });
        
        const jsContent = jsResponse.data;
        
        // Look for the target date in the JavaScript
        const targetDateMatch = jsContent.match(/new Date\(['"`]([^'"`]+)['"`]\)/i);
        
        if (targetDateMatch) {
            const targetDateStr = targetDateMatch[1];
            console.log('Found target date in JS:', targetDateStr);
            
            const targetDate = new Date(targetDateStr);
            const now = new Date();
            const timeDiff = targetDate - now;
            
            if (timeDiff <= 0) {
                return '0 horas (¡Juego Lanzado!)';
            }
            
            // Calculate time remaining
            const days = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
            const hours = Math.floor((timeDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));
            
            if (days > 0) {
                return `${days} días, ${hours} horas y ${minutes} minutos`;
            } else if (hours > 0) {
                return `${hours} horas y ${minutes} minutos`;
            } else {
                return `${minutes} minutos`;
            }
        }
        
        // Fallback: try to extract any date from the JS content
        const datePattern = /(\d{4}[-/]\d{2}[-/]\d{2})/;
        const dateMatch = jsContent.match(datePattern);
        
        if (dateMatch) {
            console.log('Found fallback date:', dateMatch[1]);
            const targetDate = new Date(dateMatch[1]);
            const now = new Date();
            const timeDiff = targetDate - now;
            
            const days = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
            return days > 0 ? `${days} días` : 'pronto';
        }
        
        console.log('Could not extract countdown from JavaScript');
        return 'tiempo desconocido';
        
    } catch (error) {
        console.error('Error fetching countdown time:', error.message);
        
        // Ultimate fallback: return a placeholder
        return 'muchas';
    }
}

// Function to start the bot after group selection
function startBot() {
    // Start scheduling if enabled
    if (config.enableScheduling) {
        startScheduling();
    } else {
        console.log('Scheduling is disabled in config. Set enableScheduling to true to start.');
    }
}

// Function to send scheduled message
async function sendScheduledMessage() {
    try {
        console.log(`Sending scheduled message at ${new Date().toLocaleString()}`);
        
        // Verify group exists
        const chat = await client.getChatById(config.targetGroupId);
        if (!chat.isGroup) {
            console.error('Target ID is not a group!');
            return;
        }
        
        // Fetch countdown time
        const countdownTime = await fetchCountdownTime();
        
        // Replace 'x' in the message with the actual countdown time
        const messageToSend = config.message.replace(/x/g, countdownTime);
        
        console.log('Message to send:', messageToSend);
        
        // Send message
        await client.sendMessage(config.targetGroupId, messageToSend);
        console.log('Message sent successfully to group:', chat.name);
        
    } catch (error) {
        console.error('Error sending scheduled message:', error);
        
        if (error.message.includes('Chat not found')) {
            console.log('Please check your group ID in config.js. You can find available group IDs above.');
        }
    }
}

// Function to start scheduling
function startScheduling() {
    if (!cron.validate(config.schedule)) {
        console.error('Invalid cron schedule format in config.js');
        return;
    }
    
    console.log(`Scheduling enabled. Messages will be sent according to: ${config.schedule}`);
    console.log('Schedule format: second minute hour day month weekday');
    
    const task = cron.schedule(config.schedule, () => {
        sendScheduledMessage();
    }, {
        scheduled: true,
        timezone: "America/New_York" // Change to your timezone
    });
    
    console.log('Scheduler started successfully!');
}

// Initialize the client
client.initialize();

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\nShutting down bot...');
    client.destroy();
    process.exit(0);
});