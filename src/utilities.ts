import { DiscordSnowflake, Snowflake } from '@sapphire/snowflake';
import { customAlphabet } from 'nanoid';
import { length, slice } from 'multibyte';
import { User, AnyContext, GuildMember, UsingClient, TopLevelBuilders, Message } from 'seyfert';
import { APIRoleColors, APITopLevelComponent, ComponentType } from 'seyfert/lib/types/index.js';
import { ObjectToLower } from 'seyfert/lib/common/index.js';

/* Sanitises a string, disabling all simple Discord markdown by prepending "\". */
export function s(content: string): string {
    return content.replace(/`/g, '\\`').replace(/\*/g, '\\*').replace(/\|/g, '\\|').replace(/_/g, '\\_').replace(/#/g, '\\#');
};

/* Generates a random alphanumeric string with the provided length. */
export function randomId(length: number): string {
    return customAlphabet('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz')(length);
};

/* Pauses code execution for the provided milliseconds, allowing for in-line code pauses. */
export function wait(time: number): Promise<unknown> {
	return new Promise((resolve) => setTimeout(resolve, time));
};

/* Checks if a provided string is a valid Discord snowflake. */
export function isValidSnowflake(snowflake: string): boolean {
	if (!/^\d{17,19}$/.test(snowflake)) return false;
	const epoch = DiscordSnowflake.generate({ timestamp: DiscordSnowflake.epoch });
	return Snowflake.compare(epoch, snowflake) < 0 && Snowflake.compare(snowflake, DiscordSnowflake.generate()) < 0;
};

/* Truncates a string using UTF-8 safe encoding. */
export function truncateString(string: string, maxLength: number = 100): string {
    const strLength = length(string);
	if (strLength <= maxLength) return string;
	return `${slice(string, 0, maxLength - 3)}...`;
};

type NameType =
| 'display'
| 'display-s'
| 'display-username'
| 'display-username-s'
| 'username-id'
| 'username-id-s'
| 'multi-line'

/* Formats a User or GuildMember username or display name with or without sanitisation. */
export function name(user: User | GuildMember, type: NameType = 'display'): string {
    const display = user instanceof User ? user.globalName : user.displayName;

	switch (type) {
		case 'display': return display ?? user.username;
		case 'display-s': return s(display ?? user.username);
		case 'display-username': return display ? `${display} (@${user.username})` : user.username;
		case 'display-username-s': return s(display ? `${display} (@${user.username})` : user.username);
		case 'username-id': return `@${user.username} [\`${user.id}\`]`;
		case 'username-id-s': return `@${s(user.username)} [\`${user.id}\`]`;

		case 'multi-line': return [
				`__ID__: \`${user.id}\`\n`,
				`__Mention__: ${user.toString()}\n`,
				`__Display Name__: ${s(display ? `${display} (@${user.username})` : user.username)}`
			].join('')
	};
};

/* Custom reviver function for JSON.parse to handle Maps. */
export function reviver(_key: string, value: any) {
    if (typeof value === 'object' && value !== null) if (value.dataType === 'Map') return new Map(value.value);
    return value;
};

/* Custom replacer function for JSON.stringify to handle Maps. */
export function replacer(_key: string, value: any) {
    if (typeof value === 'bigint') return value.toString();
    if (value instanceof Map) return { dataType: 'Map', value: [...value]};
    return value;
};

/* Converts a number colour to a padded hex code. */
export function numberToHex(color: number) {
	return `#${color.toString(16).toUpperCase().padEnd(6, '0')}`;
};

/* Converts the API role colors object to an array of colors. */
export function apiRoleColorsToArray(apiColors: APIRoleColors | ObjectToLower<APIRoleColors>): number[] {
    const primaryColor = 'primaryColor' in apiColors ? apiColors.primaryColor : apiColors.primary_color;
    const secondaryColor = 'secondaryColor' in apiColors ? apiColors.secondaryColor : apiColors.secondary_color;
    const tertiaryColor = 'tertiaryColor' in apiColors ? apiColors.tertiaryColor : apiColors.tertiary_color;

    const colors: number[] = [];
    if (primaryColor !== 0) colors.push(primaryColor);
    if (secondaryColor) colors.push(secondaryColor);
    if (tertiaryColor) colors.push(tertiaryColor);
    return colors;
};

/* Gets a value from an object with the specified path. */
export function getValueFromPath<T extends Record<string, any>>(object: T, path: string): unknown | undefined {
    return path.split('.').reduce((acc, key) => ((acc && (key in acc)) ? acc[key] : undefined), object);
};

/* Truncates an array of strings to a specific character length. */
export function truncateStringArray(array: string[], maxLength: number = 1000, separator: string = ', ') {
	const string = array.join(separator);
	const stringLength = length(string);
	if (stringLength <= maxLength) return array;

	const truncated = string.slice(0, maxLength);
	const lastSep = truncated.lastIndexOf(separator);
	if (lastSep === -1) return [];

	const newArray = truncated.slice(0, lastSep).split(separator);
	const removedItems = array.length - newArray.length;
	newArray.push(`${removedItems} more...`);

	return newArray;
};

/* Checks if a command or interaction is from an installed guild. */
export function isInstalled(context: AnyContext): boolean {
	if ('message' in context && context.message?.guildId) return true;
	if (context.interaction.context !== 0) return false;

	const guildId = context.interaction.authorizingIntegrationOwners['0'];
	if (guildId && guildId !== '0') return true;
	
	return false;
};

/* Returns either a user or guild member with the provided user ID and guild ID. */
export async function resolveUserOrMember(client: UsingClient, userId: string, guildId: string): Promise<User | GuildMember> {
	let userOrMember: User | GuildMember | undefined = client.cache.members?.get(userId, guildId);
	if (!userOrMember) userOrMember = await client.users.fetch(userId);
	return userOrMember;
};

interface ReturnTypeMap {
	['api']: APITopLevelComponent[];
	['builders']: TopLevelBuilders[];
}

/* Disables all components inside action rows */
export function disableAllComponents<T extends keyof ReturnTypeMap>(message: Message, returnType: keyof ReturnTypeMap): ReturnTypeMap[T] {
	let components = Array.from(message.components);

	for (const component of components) {
		if (component.data.type !== ComponentType.ActionRow) continue;

		const index = components.indexOf(component);
		const subComponents = component.data.components;

		for (const subComponent of subComponents) {
			if (subComponent.type === ComponentType.TextInput) continue;
			const subIndex = subComponents.indexOf(subComponent);
			subComponents[subIndex] = { ...subComponent, disabled: true };
		};

		component.data = { ...component.data, components: subComponents };
		components[index] = component;
	};

	if (returnType === 'api') return components.map((c) => c.toJSON()) as ReturnTypeMap[T];
	return components.map((c) => c.toBuilder()) as ReturnTypeMap[T];
};
